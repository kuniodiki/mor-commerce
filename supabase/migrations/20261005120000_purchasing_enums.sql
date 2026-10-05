-- =============================================================================
-- MÓR Commerce · Fase 3B · Valores de enum para compras (migración 1 de 2)
-- -----------------------------------------------------------------------------
-- Diseño: docs/PURCHASING-3B-DESIGN.md §2.8
-- En su propia migración porque un valor de enum nuevo no puede usarse en la
-- misma transacción que lo crea (la migración 2 lo usa en CHECK y funciones).
-- Aditiva: solo añade valores; no cambia ni renombra los existentes.
-- =============================================================================

alter type public.inventory_movement_type add value if not exists 'purchase_receipt';
alter type public.inventory_movement_type add value if not exists 'purchase_receipt_correction';

alter type public.inventory_reason add value if not exists 'purchase_receipt';
alter type public.inventory_reason add value if not exists 'receipt_correction';
