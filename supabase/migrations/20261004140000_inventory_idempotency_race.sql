-- =============================================================================
-- MÓR Commerce · Fase 3A · Idempotencia bajo concurrencia (corrección)
-- -----------------------------------------------------------------------------
-- Hallazgo de las pruebas: dos reintentos SIMULTÁNEOS con la misma clave podían
-- pasar la comprobación de idempotencia antes de que el primero confirmara; el
-- segundo veía después el balance ya creado/modificado y respondía con un error
-- ("ya tiene conteo inicial" / "dejaría existencias negativas") en lugar del
-- resultado original. Nunca se duplicó stock (lo impedían el PK, el índice
-- único de la clave y el bloqueo de fila), pero la respuesta era incorrecta.
--
-- Corrección: volver a comprobar la clave
--  * en la apertura, cuando el balance ya existe;
--  * en ajuste y reclasificación, después de obtener el bloqueo de la fila.
--
-- Solo CREATE OR REPLACE de las tres RPC (misma firma, mismos grants):
-- aditiva y compatible con el deploy actual (que no usa estas funciones).
-- =============================================================================

create or replace function public.inventory_open(
  p_variant_id      uuid,
  p_location_id     uuid,
  p_available       integer,
  p_damaged         integer,
  p_idempotency_key uuid,
  p_note            text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor  uuid := (select auth.uid());
  v_note   text := nullif(btrim(p_note), '');
  v_fp     text;
  v_replay jsonb;
  v_op_id  uuid;
  v_now    timestamptz := now();
  v_last   bigint;
  v_result jsonb;
begin
  if v_actor is null or not private.can_manage_catalog() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_variant_id is null or p_idempotency_key is null then
    raise exception 'Datos incompletos' using errcode = '22023';
  end if;
  perform private.inventory_check_location(p_location_id);
  perform private.inventory_check_quantity(p_available, 'Cantidad disponible', true);
  perform private.inventory_check_quantity(p_damaged, 'Cantidad dañada', true);
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'La nota admite hasta 500 caracteres' using errcode = '22023';
  end if;

  v_fp := private.inventory_fingerprint(jsonb_build_object(
    'kind', 'opening', 'variant', p_variant_id, 'location', p_location_id,
    'available', p_available, 'damaged', p_damaged, 'note', v_note));
  v_replay := private.inventory_replay(p_idempotency_key, v_fp);
  if v_replay is not null then
    return v_replay;
  end if;

  if not exists (
    select 1
      from public.product_variants v
      join public.products p on p.id = v.product_id
     where v.id = p_variant_id and v.active and p.status in ('draft', 'active')
  ) then
    raise exception 'La variante no existe, está inactiva o su producto está archivado' using errcode = '22023';
  end if;

  if exists (select 1 from public.inventory_balances where variant_id = p_variant_id and location_id = p_location_id) then
    -- Un reintento simultáneo con la misma clave pudo confirmar entre la
    -- primera comprobación y esta: entonces es un reintento, no un duplicado.
    v_replay := private.inventory_replay(p_idempotency_key, v_fp);
    if v_replay is not null then
      return v_replay;
    end if;
    raise exception 'Esta variante ya tiene conteo inicial en esta ubicación' using errcode = '23505';
  end if;

  v_result := jsonb_build_object('available', p_available, 'reserved', 0, 'in_transit', 0, 'damaged', p_damaged);

  insert into public.inventory_operations
    (kind, variant_id, location_id, reason, note, idempotency_key, request_fingerprint, result, created_by, created_at)
  values
    ('opening', p_variant_id, p_location_id, 'opening_count', v_note, p_idempotency_key, v_fp, v_result, v_actor, v_now)
  on conflict (idempotency_key) do nothing
  returning id into v_op_id;

  if v_op_id is null then
    -- Otro reintento con la misma clave terminó primero.
    return private.inventory_replay(p_idempotency_key, v_fp);
  end if;

  begin
    -- Sin movimientos de delta 0: la apertura en cero queda demostrada por el
    -- documento + la fila de balance.
    if p_available > 0 then
      insert into public.inventory_movements
        (operation_id, variant_id, location_id, movement_type, bucket, delta, reason, idempotency_key, created_by, created_at)
      values
        (v_op_id, p_variant_id, p_location_id, 'opening', 'available', p_available, 'opening_count', p_idempotency_key, v_actor, v_now)
      returning id into v_last;
    end if;
    if p_damaged > 0 then
      insert into public.inventory_movements
        (operation_id, variant_id, location_id, movement_type, bucket, delta, reason, idempotency_key, created_by, created_at)
      values
        (v_op_id, p_variant_id, p_location_id, 'opening', 'damaged', p_damaged, 'opening_count', p_idempotency_key, v_actor, v_now)
      returning id into v_last;
    end if;

    insert into public.inventory_balances
      (variant_id, location_id, available, damaged, opening_operation_id, opened_by, opened_at, last_movement_id, updated_at)
    values
      (p_variant_id, p_location_id, p_available, p_damaged, v_op_id, v_actor, v_now, v_last, v_now);
  exception when unique_violation then
    -- Apertura concurrente con otra clave: gana la primera.
    raise exception 'Esta variante ya tiene conteo inicial en esta ubicación' using errcode = '23505';
  end;

  return v_result || jsonb_build_object('operation_id', v_op_id, 'replayed', false);
end;
$$;

create or replace function public.inventory_adjust(
  p_variant_id      uuid,
  p_location_id     uuid,
  p_bucket          public.inventory_bucket,
  p_delta           integer,
  p_reason          public.inventory_reason,
  p_idempotency_key uuid,
  p_note            text default null,
  p_reference       text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor   uuid := (select auth.uid());
  v_note    text := nullif(btrim(p_note), '');
  v_ref     text := nullif(btrim(p_reference), '');
  v_fp      text;
  v_replay  jsonb;
  v_bal     public.inventory_balances%rowtype;
  v_current integer;
  v_op_id   uuid;
  v_mov_id  bigint;
  v_now     timestamptz := now();
  v_result  jsonb;
begin
  if v_actor is null or not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_variant_id is null or p_idempotency_key is null or p_bucket is null or p_reason is null then
    raise exception 'Datos incompletos' using errcode = '22023';
  end if;
  perform private.inventory_check_location(p_location_id);
  if p_bucket not in ('available', 'damaged') then
    raise exception 'En esta fase solo se ajustan existencias disponibles o dañadas' using errcode = '22023';
  end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 100000 then
    raise exception 'Cantidad del ajuste inválida' using errcode = '22023';
  end if;
  if p_reason not in ('found', 'missing', 'count_correction')
     or (p_reason = 'found' and p_delta < 0)
     or (p_reason = 'missing' and p_delta > 0) then
    raise exception 'Motivo no válido para este ajuste' using errcode = '22023';
  end if;
  if (v_note is not null and char_length(v_note) > 500) or (v_ref is not null and char_length(v_ref) > 120) then
    raise exception 'Nota o referencia demasiado larga' using errcode = '22023';
  end if;

  v_fp := private.inventory_fingerprint(jsonb_build_object(
    'kind', 'adjustment', 'variant', p_variant_id, 'location', p_location_id, 'bucket', p_bucket,
    'delta', p_delta, 'reason', p_reason, 'note', v_note, 'reference', v_ref));
  v_replay := private.inventory_replay(p_idempotency_key, v_fp);
  if v_replay is not null then
    return v_replay;
  end if;

  select * into v_bal
    from public.inventory_balances
   where variant_id = p_variant_id and location_id = p_location_id
   for update;
  if not found then
    raise exception 'Primero registra el conteo inicial de esta variante en esta ubicación' using errcode = 'P0002';
  end if;

  -- Tras obtener el bloqueo: si otra petición con la misma clave terminó
  -- mientras esperábamos, devolver su resultado (no validar de nuevo).
  v_replay := private.inventory_replay(p_idempotency_key, v_fp);
  if v_replay is not null then
    return v_replay;
  end if;

  v_current := case p_bucket when 'available' then v_bal.available else v_bal.damaged end;
  if v_current + p_delta < 0 then
    raise exception 'La operación dejaría existencias negativas' using errcode = '23514';
  end if;

  if p_bucket = 'available' then
    v_bal.available := v_bal.available + p_delta;
  else
    v_bal.damaged := v_bal.damaged + p_delta;
  end if;
  v_result := private.inventory_balance_json(v_bal);

  insert into public.inventory_operations
    (kind, variant_id, location_id, reason, note, reference, idempotency_key, request_fingerprint, result, created_by, created_at)
  values
    ('adjustment', p_variant_id, p_location_id, p_reason, v_note, v_ref, p_idempotency_key, v_fp, v_result, v_actor, v_now)
  on conflict (idempotency_key) do nothing
  returning id into v_op_id;
  if v_op_id is null then
    return private.inventory_replay(p_idempotency_key, v_fp);
  end if;

  insert into public.inventory_movements
    (operation_id, variant_id, location_id, movement_type, bucket, delta, reason, idempotency_key, created_by, created_at)
  values
    (v_op_id, p_variant_id, p_location_id, 'adjustment', p_bucket, p_delta, p_reason, p_idempotency_key, v_actor, v_now)
  returning id into v_mov_id;

  update public.inventory_balances
     set available        = available + case when p_bucket = 'available' then p_delta else 0 end,
         damaged          = damaged   + case when p_bucket = 'damaged'   then p_delta else 0 end,
         last_movement_id = v_mov_id,
         updated_at       = v_now
   where variant_id = p_variant_id and location_id = p_location_id;

  return v_result || jsonb_build_object('operation_id', v_op_id, 'replayed', false);
end;
$$;

create or replace function public.inventory_reclassify(
  p_variant_id      uuid,
  p_location_id     uuid,
  p_from_bucket     public.inventory_bucket,
  p_to_bucket       public.inventory_bucket,
  p_quantity        integer,
  p_reason          public.inventory_reason,
  p_idempotency_key uuid,
  p_note            text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor  uuid := (select auth.uid());
  v_note   text := nullif(btrim(p_note), '');
  v_fp     text;
  v_replay jsonb;
  v_bal    public.inventory_balances%rowtype;
  v_from   integer;
  v_op_id  uuid;
  v_mov_id bigint;
  v_now    timestamptz := now();
  v_result jsonb;
begin
  if v_actor is null or not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_variant_id is null or p_idempotency_key is null or p_reason is null
     or p_from_bucket is null or p_to_bucket is null then
    raise exception 'Datos incompletos' using errcode = '22023';
  end if;
  perform private.inventory_check_location(p_location_id);
  if not ((p_from_bucket = 'available' and p_to_bucket = 'damaged')
       or (p_from_bucket = 'damaged' and p_to_bucket = 'available')) then
    raise exception 'Solo se reclasifica entre disponible y dañado' using errcode = '22023';
  end if;
  perform private.inventory_check_quantity(p_quantity, 'Cantidad', false);
  if not (p_reason = 'count_correction'
       or (p_reason = 'damaged' and p_to_bucket = 'damaged')
       or (p_reason = 'recovered' and p_to_bucket = 'available')) then
    raise exception 'Motivo no válido para esta reclasificación' using errcode = '22023';
  end if;
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'La nota admite hasta 500 caracteres' using errcode = '22023';
  end if;

  v_fp := private.inventory_fingerprint(jsonb_build_object(
    'kind', 'reclassification', 'variant', p_variant_id, 'location', p_location_id, 'from', p_from_bucket,
    'to', p_to_bucket, 'quantity', p_quantity, 'reason', p_reason, 'note', v_note));
  v_replay := private.inventory_replay(p_idempotency_key, v_fp);
  if v_replay is not null then
    return v_replay;
  end if;

  select * into v_bal
    from public.inventory_balances
   where variant_id = p_variant_id and location_id = p_location_id
   for update;
  if not found then
    raise exception 'Primero registra el conteo inicial de esta variante en esta ubicación' using errcode = 'P0002';
  end if;

  -- Tras obtener el bloqueo: si otra petición con la misma clave terminó
  -- mientras esperábamos, devolver su resultado (no validar de nuevo).
  v_replay := private.inventory_replay(p_idempotency_key, v_fp);
  if v_replay is not null then
    return v_replay;
  end if;

  v_from := case p_from_bucket when 'available' then v_bal.available else v_bal.damaged end;
  if v_from < p_quantity then
    raise exception 'La operación dejaría existencias negativas' using errcode = '23514';
  end if;

  if p_from_bucket = 'available' then
    v_bal.available := v_bal.available - p_quantity;
    v_bal.damaged   := v_bal.damaged + p_quantity;
  else
    v_bal.damaged   := v_bal.damaged - p_quantity;
    v_bal.available := v_bal.available + p_quantity;
  end if;
  v_result := private.inventory_balance_json(v_bal);

  insert into public.inventory_operations
    (kind, variant_id, location_id, reason, note, idempotency_key, request_fingerprint, result, created_by, created_at)
  values
    ('reclassification', p_variant_id, p_location_id, p_reason, v_note, p_idempotency_key, v_fp, v_result, v_actor, v_now)
  on conflict (idempotency_key) do nothing
  returning id into v_op_id;
  if v_op_id is null then
    return private.inventory_replay(p_idempotency_key, v_fp);
  end if;

  insert into public.inventory_movements
    (operation_id, variant_id, location_id, movement_type, bucket, delta, reason, idempotency_key, created_by, created_at)
  values
    (v_op_id, p_variant_id, p_location_id, 'reclassification', p_from_bucket, -p_quantity, p_reason, p_idempotency_key, v_actor, v_now),
    (v_op_id, p_variant_id, p_location_id, 'reclassification', p_to_bucket, p_quantity, p_reason, p_idempotency_key, v_actor, v_now);
  select max(id) into v_mov_id from public.inventory_movements where operation_id = v_op_id;

  update public.inventory_balances
     set available        = v_bal.available,
         damaged          = v_bal.damaged,
         last_movement_id = v_mov_id,
         updated_at       = v_now
   where variant_id = p_variant_id and location_id = p_location_id;

  return v_result || jsonb_build_object('operation_id', v_op_id, 'replayed', false);
end;
$$;
