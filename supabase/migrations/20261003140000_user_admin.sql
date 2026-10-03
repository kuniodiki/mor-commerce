-- =============================================================================
-- MÓR Commerce · Fase 2 · Gestión de usuarios (admin)
-- -----------------------------------------------------------------------------
-- Reglas:
--  * Solo un admin ACTIVO gestiona usuarios (private.is_admin()).
--  * El flujo normal solo asigna los roles `operation` o `seller`.
--    Crear o promover otro `admin` NO está disponible por RPC: es una operación
--    protegida que el propietario hace en el SQL Editor (docs/SECURITY.md).
--  * Un admin no puede modificarse a sí mismo ni modificar/degradar a otro admin
--    con estas funciones (evita quedarse sin administradores por accidente).
--  * Rol + estado + ubicaciones se cambian en UNA transacción.
--  * Nunca se borran usuarios: se desactivan (historial intacto).
--  * Las contraseñas nunca pasan por estas tablas: las gestiona Supabase Auth.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Validación común (interna)
-- -----------------------------------------------------------------------------
create or replace function private.assert_manageable_user(p_user_id uuid, p_role public.app_role)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_current public.app_role;
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  if p_user_id = (select auth.uid()) then
    raise exception 'No puedes modificar tu propio rol, estado o ubicaciones' using errcode = '42501';
  end if;

  select role into v_current from public.profiles where id = p_user_id;
  if v_current is null then
    raise exception 'Perfil inexistente' using errcode = 'P0002';
  end if;

  if v_current = 'admin' then
    raise exception 'Operación protegida: un administrador solo se modifica desde el procedimiento del propietario'
      using errcode = '42501';
  end if;

  if p_role = 'admin' then
    raise exception 'Operación protegida: no se puede asignar el rol administrador desde el panel'
      using errcode = '42501';
  end if;
end;
$$;

create or replace function private.assert_locations_exist(p_location_ids uuid[])
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ids uuid[] := coalesce(p_location_ids, '{}');
begin
  if exists (
    select 1 from unnest(v_ids) as x (id)
     where not exists (select 1 from public.locations l where l.id = x.id)
  ) then
    raise exception 'Ubicación inexistente' using errcode = '22023';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Directorio de usuarios (admin). Incluye correo y estado de la invitación,
-- que viven en auth.users (no expuesto por la API).
-- -----------------------------------------------------------------------------
create or replace function public.admin_list_users()
returns table (
  id                 uuid,
  email              text,
  display_name       text,
  role               public.app_role,
  active             boolean,
  location_ids       uuid[],
  invited_at         timestamptz,
  email_confirmed_at timestamptz,
  last_sign_in_at    timestamptz,
  created_at         timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  return query
    select p.id,
           u.email::text,
           p.display_name,
           p.role,
           p.active,
           coalesce(array_agg(ul.location_id order by ul.location_id) filter (where ul.location_id is not null), '{}'),
           u.invited_at,
           u.email_confirmed_at,
           u.last_sign_in_at,
           p.created_at
      from public.profiles p
      join auth.users u on u.id = p.id
      left join public.user_locations ul on ul.user_id = p.id
     group by p.id, u.email, u.invited_at, u.email_confirmed_at, u.last_sign_in_at
     order by p.display_name;
end;
$$;

-- -----------------------------------------------------------------------------
-- Cambiar rol + estado + ubicaciones en una sola transacción
-- -----------------------------------------------------------------------------
create or replace function public.admin_update_user_access(
  p_user_id      uuid,
  p_role         public.app_role,
  p_active       boolean,
  p_location_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_manageable_user(p_user_id, p_role);
  perform private.assert_locations_exist(p_location_ids);

  if p_active and coalesce(cardinality(p_location_ids), 0) = 0 then
    raise exception 'Un usuario activo necesita al menos una ubicación' using errcode = '22023';
  end if;

  update public.profiles set role = p_role, active = p_active where id = p_user_id;

  delete from public.user_locations
   where user_id = p_user_id
     and location_id <> all (coalesce(p_location_ids, '{}'));

  insert into public.user_locations (user_id, location_id)
  select p_user_id, x.id from unnest(coalesce(p_location_ids, '{}')) as x (id)
  on conflict (user_id, location_id) do nothing;
end;
$$;

-- -----------------------------------------------------------------------------
-- Completar el perfil de un usuario recién invitado (nombre + acceso).
-- La cuenta Auth la crea el servidor con la Admin API; el trigger crea el
-- perfil como `seller` inactivo; esta función lo deja listo en una transacción.
-- -----------------------------------------------------------------------------
create or replace function public.admin_provision_invited_user(
  p_user_id      uuid,
  p_display_name text,
  p_role         public.app_role,
  p_location_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if char_length(coalesce(trim(p_display_name), '')) not between 1 and 120 then
    raise exception 'Nombre inválido' using errcode = '22023';
  end if;

  perform public.admin_update_user_access(p_user_id, p_role, true, p_location_ids);
  update public.profiles set display_name = trim(p_display_name) where id = p_user_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Endurecer las funciones existentes con las mismas reglas
-- -----------------------------------------------------------------------------
create or replace function public.admin_update_profile(
  p_user_id      uuid,
  p_display_name text,
  p_role         public.app_role,
  p_active       boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_manageable_user(p_user_id, p_role);

  update public.profiles
     set display_name = p_display_name,
         role         = p_role,
         active       = p_active
   where id = p_user_id;
end;
$$;

create or replace function public.admin_set_user_locations(
  p_user_id      uuid,
  p_location_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.app_role;
begin
  select role into v_role from public.profiles where id = p_user_id;
  perform private.assert_manageable_user(p_user_id, coalesce(v_role, 'seller'));
  perform private.assert_locations_exist(p_location_ids);

  delete from public.user_locations
   where user_id = p_user_id
     and location_id <> all (coalesce(p_location_ids, '{}'));

  insert into public.user_locations (user_id, location_id)
  select p_user_id, x.id from unnest(coalesce(p_location_ids, '{}')) as x (id)
  on conflict (user_id, location_id) do nothing;
end;
$$;

-- -----------------------------------------------------------------------------
-- Permisos de ejecución
-- -----------------------------------------------------------------------------
revoke all on function private.assert_manageable_user(uuid, public.app_role) from public, anon, authenticated;
revoke all on function private.assert_locations_exist(uuid[]) from public, anon, authenticated;

revoke all on function public.admin_list_users() from public, anon;
revoke all on function public.admin_update_user_access(uuid, public.app_role, boolean, uuid[]) from public, anon;
revoke all on function public.admin_provision_invited_user(uuid, text, public.app_role, uuid[]) from public, anon;

grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_update_user_access(uuid, public.app_role, boolean, uuid[]) to authenticated;
grant execute on function public.admin_provision_invited_user(uuid, text, public.app_role, uuid[]) to authenticated;
