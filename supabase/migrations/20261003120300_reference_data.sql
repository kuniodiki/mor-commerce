-- =============================================================================
-- MÓR Commerce · Fase 2 · Datos de referencia (reales, no demo)
-- -----------------------------------------------------------------------------
-- Categorías iniciales definidas por MÓR y ubicaciones previstas en el plan.
-- El tipo de cada ubicación (bodega/custodia/vendedor/tienda) está por definir.
-- Idempotente: se puede aplicar sobre una base con datos.
-- =============================================================================

insert into public.categories (slug, name, sort_order) values
  ('anillos',  'Anillos',  1),
  ('aretes',   'Aretes',   2),
  ('collares', 'Collares', 3),
  ('pulseras', 'Pulseras', 4)
on conflict (slug) do nothing;

insert into public.locations (code, name, type, active) values
  ('PZR', 'Poza Rica', null, true),
  ('PUE', 'Puebla',    null, true),
  ('XAL', 'Xalapa',    null, true)
on conflict (code) do nothing;
