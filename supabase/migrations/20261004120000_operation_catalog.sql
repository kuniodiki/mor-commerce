-- =============================================================================
-- MÓR Commerce · Catálogo gestionable por `operation`
-- -----------------------------------------------------------------------------
-- Contexto: la cuenta de operación (Poza Rica) da de alta el catálogo real sin
-- compartir la cuenta admin.
--
-- `operation` (activo) puede ahora: ver todo el catálogo (incluidos borradores),
-- crear y editar productos, crear y editar variantes (SKU, precio), subir /
-- reemplazar / borrar fotografías del bucket de catálogo, definir principal,
-- reordenar, activar/archivar y publicar/despublicar (reglas en la base).
--
-- Sigue siendo SOLO admin: categorías y colecciones, borrar productos y
-- variantes, costos (private.variant_costs y sus RPC), usuarios, roles,
-- ubicaciones, bucket private-files. `seller` no cambia.
-- =============================================================================

create or replace function private.can_manage_catalog()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_app_role() in ('admin', 'operation'), false)
$$;

revoke all on function private.can_manage_catalog() from public, anon, authenticated;
grant execute on function private.can_manage_catalog() to authenticated;

-- -----------------------------------------------------------------------------
-- Lectura interna: quien gestiona el catálogo ve también borradores/archivados
-- -----------------------------------------------------------------------------
drop policy if exists products_select_staff on public.products;
create policy products_select_staff on public.products
  for select to authenticated
  using (private.can_manage_catalog() or (private.is_staff() and status = 'active'));

drop policy if exists product_variants_select_staff on public.product_variants;
create policy product_variants_select_staff on public.product_variants
  for select to authenticated
  using (
    private.can_manage_catalog()
    or (
      private.is_staff() and active and exists (
        select 1 from public.products p
         where p.id = product_id and p.status = 'active'
      )
    )
  );

drop policy if exists product_images_select_staff on public.product_images;
create policy product_images_select_staff on public.product_images
  for select to authenticated
  using (
    private.can_manage_catalog()
    or (
      private.is_staff() and exists (
        select 1 from public.products p
         where p.id = product_id and p.status = 'active'
      )
    )
  );

-- -----------------------------------------------------------------------------
-- Escritura de catálogo: admin u operation (las reglas de SKU, precio y
-- publicación siguen en CHECK/UNIQUE/triggers)
-- -----------------------------------------------------------------------------
drop policy if exists products_insert_admin on public.products;
drop policy if exists products_update_admin on public.products;
create policy products_insert_catalog on public.products
  for insert to authenticated with check (private.can_manage_catalog());
create policy products_update_catalog on public.products
  for update to authenticated
  using (private.can_manage_catalog()) with check (private.can_manage_catalog());
-- products_delete_admin_draft: sin cambios (solo admin borra borradores).

drop policy if exists product_variants_insert_admin on public.product_variants;
drop policy if exists product_variants_update_admin on public.product_variants;
create policy product_variants_insert_catalog on public.product_variants
  for insert to authenticated with check (private.can_manage_catalog());
create policy product_variants_update_catalog on public.product_variants
  for update to authenticated
  using (private.can_manage_catalog()) with check (private.can_manage_catalog());
-- product_variants_delete_admin: sin cambios (solo admin borra variantes).

drop policy if exists product_images_insert_admin on public.product_images;
drop policy if exists product_images_update_admin on public.product_images;
drop policy if exists product_images_delete_admin on public.product_images;
create policy product_images_insert_catalog on public.product_images
  for insert to authenticated with check (private.can_manage_catalog());
create policy product_images_update_catalog on public.product_images
  for update to authenticated
  using (private.can_manage_catalog()) with check (private.can_manage_catalog());
create policy product_images_delete_catalog on public.product_images
  for delete to authenticated using (private.can_manage_catalog());

-- -----------------------------------------------------------------------------
-- Storage: solo el bucket de fotografías de catálogo. private-files sigue admin.
-- -----------------------------------------------------------------------------
drop policy if exists product_images_objects_select_admin on storage.objects;
drop policy if exists product_images_objects_insert_admin on storage.objects;
drop policy if exists product_images_objects_update_admin on storage.objects;
drop policy if exists product_images_objects_delete_admin on storage.objects;

create policy product_images_objects_select_catalog on storage.objects
  for select to authenticated
  using (bucket_id = 'product-images' and private.can_manage_catalog());
create policy product_images_objects_insert_catalog on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and private.can_manage_catalog());
create policy product_images_objects_update_catalog on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and private.can_manage_catalog())
  with check (bucket_id = 'product-images' and private.can_manage_catalog());
create policy product_images_objects_delete_catalog on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and private.can_manage_catalog());

-- -----------------------------------------------------------------------------
-- RPC atómicas del editor: nombres de catálogo (ya no "admin_").
-- SECURITY INVOKER: RLS sigue aplicando; además validan can_manage_catalog().
-- -----------------------------------------------------------------------------
create or replace function public.catalog_set_primary_image(p_image_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_product_id uuid;
begin
  if not private.can_manage_catalog() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  select product_id into v_product_id from public.product_images where id = p_image_id;
  if v_product_id is null then
    raise exception 'Imagen inexistente' using errcode = 'P0002';
  end if;

  update public.product_images
     set is_primary = false
   where product_id = v_product_id and is_primary and id <> p_image_id;

  update public.product_images set is_primary = true where id = p_image_id;
end;
$$;

create or replace function public.catalog_reorder_product_images(p_product_id uuid, p_image_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not private.can_manage_catalog() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  update public.product_images i
     set sort_order = o.ord
    from unnest(p_image_ids) with ordinality as o (id, ord)
   where i.id = o.id
     and i.product_id = p_product_id;
end;
$$;

revoke all on function public.catalog_set_primary_image(uuid) from public, anon;
revoke all on function public.catalog_reorder_product_images(uuid, uuid[]) from public, anon;
grant execute on function public.catalog_set_primary_image(uuid) to authenticated;
grant execute on function public.catalog_reorder_product_images(uuid, uuid[]) to authenticated;

-- Compatibilidad: admin_set_primary_image / admin_reorder_product_images se
-- conservan sin cambios (solo admin) porque el código ya desplegado las usa.
-- El código nuevo usa catalog_*; las antiguas se retirarán en una migración
-- posterior al despliegue.
