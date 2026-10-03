-- =============================================================================
-- MÓR Commerce · Fase 2 · Identidad, roles y ubicaciones
-- -----------------------------------------------------------------------------
-- * Perfiles ligados a auth.users (sin contraseñas: Auth las gestiona).
-- * Roles: admin · operation · seller.
-- * Ubicaciones (bodega, custodia, vendedor, tienda) sin asumir local físico.
-- * Asignación usuario ↔ ubicación (user_locations) como fuente de autorización.
-- * Funciones de autorización en el esquema `private` (NO expuesto por la API).
-- * Cambios de rol/estado/ubicaciones SOLO mediante funciones administrativas.
-- Documentación: docs/SECURITY.md, docs/DATA-MODEL.md
-- =============================================================================

create schema if not exists private;
comment on schema private is 'MÓR: funciones y datos internos. No se expone en la Data API.';

revoke all on schema private from public, anon, authenticated;
-- `authenticated` necesita USAGE para evaluar políticas RLS que llaman a
-- funciones de este esquema. No recibe privilegios sobre tablas privadas.
grant usage on schema private to authenticated;

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'operation', 'seller');
create type public.location_type as enum ('warehouse', 'custody', 'seller', 'store');

-- -----------------------------------------------------------------------------
-- Utilidad: updated_at
-- -----------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- profiles
-- -----------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 120),
  role         public.app_role not null default 'seller',
  active       boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on table public.profiles is 'Perfil de aplicación. Rol y estado solo cambian vía funciones admin_*.';
comment on column public.profiles.active is 'false = sin acceso al panel aunque exista la cuenta Auth.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- locations
-- -----------------------------------------------------------------------------
create table public.locations (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique check (code ~ '^[A-Z0-9]{2,10}$'),
  name       text not null check (char_length(name) between 1 and 120),
  type       public.location_type,          -- null = por definir
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.locations is 'Ubicación de inventario: bodega, custodia, vendedor o tienda. No implica local físico.';

create trigger locations_set_updated_at
  before update on public.locations
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- user_locations
-- -----------------------------------------------------------------------------
create table public.user_locations (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  can_receive boolean not null default false,
  created_at  timestamptz not null default now(),
  primary key (user_id, location_id)
);
create index user_locations_location_idx on public.user_locations (location_id);
comment on table public.user_locations is 'Ubicaciones autorizadas por usuario. El admin opera en todas sin necesidad de filas.';

-- -----------------------------------------------------------------------------
-- Funciones de autorización (SECURITY DEFINER, search_path vacío)
-- Leen profiles/user_locations como propietario para evitar recursión de RLS.
-- -----------------------------------------------------------------------------
create or replace function private.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid())
    and p.active
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_app_role() = 'admin', false)
$$;

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_app_role() is not null
$$;

create or replace function private.has_location(p_location_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin()
      or exists (
        select 1
        from public.user_locations ul
        join public.profiles p on p.id = ul.user_id
        where ul.user_id = (select auth.uid())
          and ul.location_id = p_location_id
          and p.active
      )
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function
  private.current_app_role(),
  private.is_admin(),
  private.is_staff(),
  private.has_location(uuid)
to authenticated;

-- -----------------------------------------------------------------------------
-- Perfil automático al crear un usuario en Auth.
-- Nunca se confía en metadatos del usuario para el rol: siempre seller inactivo.
-- -----------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, role, active)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      split_part(coalesce(new.email, 'usuario'), '@', 1)
    ),
    'seller',
    false
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Auth (supabase_auth_admin) inserta en auth.users y dispara el trigger.
grant usage on schema private to supabase_auth_admin;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.profiles       enable row level security;
alter table public.locations      enable row level security;
alter table public.user_locations enable row level security;

-- profiles: cada quien ve su propio perfil; admin ve todos. Sin escritura directa.
create policy profiles_select_own_or_admin on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or private.is_admin());

-- locations: solo las asignadas (admin: todas). Escritura: admin.
create policy locations_select_assigned on public.locations
  for select to authenticated
  using (private.has_location(id));

create policy locations_insert_admin on public.locations
  for insert to authenticated
  with check (private.is_admin());

create policy locations_update_admin on public.locations
  for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());

-- user_locations: cada quien ve sus filas; admin todas. Sin escritura directa.
create policy user_locations_select_own_or_admin on public.user_locations
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin());

-- -----------------------------------------------------------------------------
-- Grants explícitos (Supabase concede privilegios por defecto en `public`;
-- se revocan y se otorga solo lo necesario).
-- -----------------------------------------------------------------------------
revoke all on table public.profiles, public.locations, public.user_locations from anon, authenticated;

grant select on table public.profiles       to authenticated;
grant select on table public.user_locations to authenticated;
grant select, insert, update on table public.locations to authenticated;

-- -----------------------------------------------------------------------------
-- Operaciones administrativas (únicas vías para cambiar rol/estado/ubicaciones)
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
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  if p_user_id = (select auth.uid()) and (p_role <> 'admin' or not p_active) then
    raise exception 'Un administrador no puede retirarse a sí mismo el rol ni desactivarse'
      using errcode = '42501';
  end if;

  update public.profiles
     set display_name = p_display_name,
         role         = p_role,
         active       = p_active
   where id = p_user_id;

  if not found then
    raise exception 'Perfil inexistente' using errcode = 'P0002';
  end if;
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
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'Perfil inexistente' using errcode = 'P0002';
  end if;

  delete from public.user_locations
   where user_id = p_user_id
     and location_id <> all (coalesce(p_location_ids, '{}'));

  insert into public.user_locations (user_id, location_id)
  select p_user_id, l.id
    from public.locations l
   where l.id = any (coalesce(p_location_ids, '{}'))
  on conflict (user_id, location_id) do nothing;
end;
$$;

revoke all on function public.admin_update_profile(uuid, text, public.app_role, boolean) from public, anon;
revoke all on function public.admin_set_user_locations(uuid, uuid[]) from public, anon;
grant execute on function public.admin_update_profile(uuid, text, public.app_role, boolean) to authenticated;
grant execute on function public.admin_set_user_locations(uuid, uuid[]) to authenticated;
