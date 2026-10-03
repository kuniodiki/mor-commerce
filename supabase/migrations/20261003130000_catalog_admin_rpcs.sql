-- =============================================================================
-- MÓR Commerce · Fase 2 · Operaciones atómicas del CRUD de catálogo
-- -----------------------------------------------------------------------------
-- Cambiar la imagen principal o reordenar fotografías requiere varias
-- actualizaciones que deben ocurrir en UNA transacción (un producto publicado
-- nunca puede quedarse sin imagen principal, ver guard_published_requirements).
-- SECURITY INVOKER: se ejecutan con los permisos del usuario, así que RLS
-- (solo admin escribe catálogo) sigue aplicando; además validan is_admin().
-- =============================================================================

create or replace function public.admin_set_primary_image(p_image_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_product_id uuid;
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  select product_id into v_product_id from public.product_images where id = p_image_id;
  if v_product_id is null then
    raise exception 'Imagen inexistente' using errcode = 'P0002';
  end if;

  update public.product_images
     set is_primary = false
   where product_id = v_product_id and is_primary and id <> p_image_id;

  update public.product_images
     set is_primary = true
   where id = p_image_id;
end;
$$;

create or replace function public.admin_reorder_product_images(p_product_id uuid, p_image_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  update public.product_images i
     set sort_order = o.ord
    from unnest(p_image_ids) with ordinality as o (id, ord)
   where i.id = o.id
     and i.product_id = p_product_id;
end;
$$;

revoke all on function public.admin_set_primary_image(uuid) from public, anon;
revoke all on function public.admin_reorder_product_images(uuid, uuid[]) from public, anon;
grant execute on function public.admin_set_primary_image(uuid) to authenticated;
grant execute on function public.admin_reorder_product_images(uuid, uuid[]) to authenticated;
