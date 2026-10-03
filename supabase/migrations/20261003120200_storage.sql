-- =============================================================================
-- MÓR Commerce · Fase 2 · Storage
-- -----------------------------------------------------------------------------
-- product-images  (público): fotografías de catálogo. Lectura por URL pública.
--                 Subir / reemplazar / borrar: solo admin.
--                 Rutas con UUID (no adivinables); sin política de listado para
--                 anon, así que no se pueden enumerar archivos.
-- private-files   (privado): documentos internos (facturas, comprobantes…).
--                 Todo acceso: solo admin. Descarga mediante URL firmada.
-- Los logos MÓR siguen en public/brand/ (activos versionados del proyecto).
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 8388608,
     array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('private-files', 'private-files', false, 20971520, null)
on conflict (id) do nothing;

-- product-images ---------------------------------------------------------------
create policy product_images_objects_select_admin on storage.objects
  for select to authenticated
  using (bucket_id = 'product-images' and private.is_admin());

create policy product_images_objects_insert_admin on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and private.is_admin());

create policy product_images_objects_update_admin on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and private.is_admin())
  with check (bucket_id = 'product-images' and private.is_admin());

create policy product_images_objects_delete_admin on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and private.is_admin());

-- private-files ----------------------------------------------------------------
create policy private_files_objects_select_admin on storage.objects
  for select to authenticated
  using (bucket_id = 'private-files' and private.is_admin());

create policy private_files_objects_insert_admin on storage.objects
  for insert to authenticated
  with check (bucket_id = 'private-files' and private.is_admin());

create policy private_files_objects_update_admin on storage.objects
  for update to authenticated
  using (bucket_id = 'private-files' and private.is_admin())
  with check (bucket_id = 'private-files' and private.is_admin());

create policy private_files_objects_delete_admin on storage.objects
  for delete to authenticated
  using (bucket_id = 'private-files' and private.is_admin());
