-- =============================================================================
-- MÓR Commerce · Fase 3A · Inventario inicial y movimientos
-- -----------------------------------------------------------------------------
-- Diseño: docs/INVENTORY-3A-DESIGN.md
--
-- * inventory_operations: un documento por operación lógica (idempotente).
-- * inventory_movements:  ledger inmutable (una línea por bucket afectado).
-- * inventory_balances:   proyección por variante + ubicación. La fila SOLO la
--                         crea la apertura: sin fila = "Sin contar".
-- * Escritura exclusivamente por RPC SECURITY DEFINER. El navegador solo lee
--   (admin: todo; operation: sus ubicaciones; seller/anon: nada).
--
-- Migración ADITIVA: solo crea tipos, tablas, funciones, políticas y grants.
-- No altera ni elimina estructuras existentes (compatible con el deploy 3ec5ca8).
-- Fuera de alcance: compras, costos, ventas, reservas, transferencias.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.inventory_bucket as enum ('available', 'reserved', 'in_transit', 'damaged');
create type public.inventory_movement_type as enum ('opening', 'adjustment', 'reclassification');
create type public.inventory_reason as enum (
  'opening_count',     -- conteo físico inicial
  'found',             -- pieza encontrada (+)
  'missing',           -- pieza faltante (−)
  'count_correction',  -- corrección de conteo (±)
  'damaged',           -- disponible → dañado
  'recovered'          -- dañado → disponible
);

-- -----------------------------------------------------------------------------
-- inventory_operations (documento)
-- -----------------------------------------------------------------------------
create table public.inventory_operations (
  id                  uuid primary key default gen_random_uuid(),
  kind                public.inventory_movement_type not null,
  variant_id          uuid not null references public.product_variants (id) on delete restrict,
  location_id         uuid not null references public.locations (id) on delete restrict,
  reason              public.inventory_reason not null,
  note                text check (note is null or char_length(note) between 1 and 500),
  reference           text check (reference is null or char_length(reference) between 1 and 120),
  idempotency_key     uuid not null unique,
  request_fingerprint text not null check (request_fingerprint ~ '^[0-9a-f]{64}$'),
  result              jsonb not null,
  created_by          uuid not null references public.profiles (id) on delete restrict,
  created_at          timestamptz not null default now()
);
create index inventory_operations_variant_location_idx
  on public.inventory_operations (variant_id, location_id, created_at);
create index inventory_operations_location_idx
  on public.inventory_operations (location_id, created_at desc);
comment on table public.inventory_operations is
  'Documento de inventario (apertura, ajuste, reclasificación). Inmutable. Solo RPC inventory_*.';
comment on column public.inventory_operations.request_fingerprint is
  'SHA-256 de los parámetros normalizados: compara reintentos con la misma idempotency_key.';
comment on column public.inventory_operations.result is
  'Cantidades resultantes devueltas al cliente (sin datos personales).';

-- -----------------------------------------------------------------------------
-- inventory_movements (ledger)
-- -----------------------------------------------------------------------------
create table public.inventory_movements (
  id              bigint generated always as identity primary key,
  operation_id    uuid not null references public.inventory_operations (id) on delete restrict,
  variant_id      uuid not null references public.product_variants (id) on delete restrict,
  location_id     uuid not null references public.locations (id) on delete restrict,
  movement_type   public.inventory_movement_type not null,
  bucket          public.inventory_bucket not null,
  delta           integer not null check (delta <> 0),
  reason          public.inventory_reason not null,
  idempotency_key uuid not null,
  created_by      uuid not null references public.profiles (id) on delete restrict,
  created_at      timestamptz not null default now(),
  constraint inventory_movements_opening_positive check (movement_type <> 'opening' or delta > 0)
);
-- Una sola línea de apertura por variante/ubicación/bucket (segunda barrera).
create unique index inventory_movements_one_opening_idx
  on public.inventory_movements (variant_id, location_id, bucket)
  where movement_type = 'opening';
create index inventory_movements_variant_location_idx
  on public.inventory_movements (variant_id, location_id, id);
create index inventory_movements_operation_idx on public.inventory_movements (operation_id);
comment on table public.inventory_movements is
  'Ledger inmutable. Saldo de un bucket = suma de delta. Nunca se edita ni se borra.';

-- -----------------------------------------------------------------------------
-- inventory_balances (proyección)
-- -----------------------------------------------------------------------------
create table public.inventory_balances (
  variant_id           uuid not null references public.product_variants (id) on delete restrict,
  location_id          uuid not null references public.locations (id) on delete restrict,
  available            integer not null default 0 check (available >= 0),
  reserved             integer not null default 0 check (reserved >= 0),
  in_transit           integer not null default 0 check (in_transit >= 0),
  damaged              integer not null default 0 check (damaged >= 0),
  on_hand              integer generated always as (available + reserved + damaged) stored,
  opening_operation_id uuid not null unique references public.inventory_operations (id) on delete restrict,
  opened_by            uuid not null references public.profiles (id) on delete restrict,
  opened_at            timestamptz not null,
  last_movement_id     bigint references public.inventory_movements (id) on delete restrict,
  updated_at           timestamptz not null default now(),
  primary key (variant_id, location_id)
);
create index inventory_balances_location_idx on public.inventory_balances (location_id);
comment on table public.inventory_balances is
  'Existencias por variante + ubicación. La fila existe solo tras la apertura (sin fila = sin contar).';
comment on column public.inventory_balances.on_hand is
  'Físico en la ubicación: disponible + reservado + dañado (tránsito no está en la ubicación).';

-- -----------------------------------------------------------------------------
-- Defensa adicional: ni anon ni authenticated escriben estas tablas aunque
-- alguien les concediera privilegios por error. El historial no se edita.
-- Las RPC corren como propietario (SECURITY DEFINER) y sí pueden escribir.
-- -----------------------------------------------------------------------------
create or replace function private.inventory_guard_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and tg_table_name in ('inventory_operations', 'inventory_movements') then
    raise exception 'El historial de inventario es inmutable' using errcode = '42501';
  end if;
  if current_user in ('anon', 'authenticated') then
    raise exception 'Las existencias solo cambian mediante operaciones autorizadas' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger inventory_operations_guard
  before insert or update or delete on public.inventory_operations
  for each row execute function private.inventory_guard_write();
create trigger inventory_movements_guard
  before insert or update or delete on public.inventory_movements
  for each row execute function private.inventory_guard_write();
create trigger inventory_balances_guard
  before insert or update or delete on public.inventory_balances
  for each row execute function private.inventory_guard_write();

-- -----------------------------------------------------------------------------
-- RLS + grants: solo lectura, admin y operation en sus ubicaciones.
-- seller no recibe acceso en Fase 3A.
-- -----------------------------------------------------------------------------
alter table public.inventory_operations enable row level security;
alter table public.inventory_movements  enable row level security;
alter table public.inventory_balances   enable row level security;

create policy inventory_operations_select on public.inventory_operations
  for select to authenticated
  using (private.can_manage_catalog() and private.has_location(location_id));
create policy inventory_movements_select on public.inventory_movements
  for select to authenticated
  using (private.can_manage_catalog() and private.has_location(location_id));
create policy inventory_balances_select on public.inventory_balances
  for select to authenticated
  using (private.can_manage_catalog() and private.has_location(location_id));

revoke all on table public.inventory_operations, public.inventory_movements, public.inventory_balances
  from public, anon, authenticated;
grant select on table public.inventory_operations, public.inventory_movements, public.inventory_balances
  to authenticated;

-- -----------------------------------------------------------------------------
-- Utilidades internas
-- -----------------------------------------------------------------------------
create or replace function private.inventory_fingerprint(p_request jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(p_request::text, 'UTF8')), 'hex')
$$;

-- Reintento con la misma clave: mismo actor y mismos datos → resultado original.
create or replace function private.inventory_replay(p_idempotency_key uuid, p_fingerprint text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_op public.inventory_operations%rowtype;
begin
  select * into v_op from public.inventory_operations where idempotency_key = p_idempotency_key;
  if not found then
    return null;
  end if;
  if v_op.created_by <> (select auth.uid()) or v_op.request_fingerprint <> p_fingerprint then
    raise exception 'Clave de idempotencia reutilizada con otros datos' using errcode = '22023';
  end if;
  return v_op.result || jsonb_build_object('operation_id', v_op.id, 'replayed', true);
end;
$$;

create or replace function private.inventory_check_quantity(p_value integer, p_label text, p_allow_zero boolean)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_value is null or p_value < 0 or p_value > 100000 or (not p_allow_zero and p_value = 0) then
    raise exception '% inválido', p_label using errcode = '22023';
  end if;
end;
$$;

create or replace function private.inventory_check_location(p_location_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_location_id is null then
    raise exception 'Ubicación requerida' using errcode = '22023';
  end if;
  if not private.has_location(p_location_id) then
    raise exception 'No tienes asignada esta ubicación' using errcode = '42501';
  end if;
  if not exists (select 1 from public.locations where id = p_location_id and active) then
    raise exception 'Ubicación inexistente o inactiva' using errcode = '22023';
  end if;
end;
$$;

create or replace function private.inventory_balance_json(b public.inventory_balances)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'available', b.available, 'reserved', b.reserved,
    'in_transit', b.in_transit, 'damaged', b.damaged
  )
$$;

revoke all on function
  private.inventory_guard_write(),
  private.inventory_fingerprint(jsonb),
  private.inventory_replay(uuid, text),
  private.inventory_check_quantity(integer, text, boolean),
  private.inventory_check_location(uuid),
  private.inventory_balance_json(public.inventory_balances)
from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- RPC: apertura (conteo físico inicial). admin u operation, una sola vez.
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- RPC: ajuste administrativo (solo admin). Bloquea la fila de balance.
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- RPC: reclasificación disponible ↔ dañado (solo admin). Conserva el total.
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- RPC: historial por documento (incluye aperturas en cero) con nombre del actor.
-- admin; operation solo en sus ubicaciones.
-- -----------------------------------------------------------------------------
create or replace function public.inventory_history(
  p_location_id uuid,
  p_variant_id  uuid default null,
  p_limit       integer default 50
)
returns table (
  operation_id    uuid,
  created_at      timestamptz,
  kind            public.inventory_movement_type,
  reason          public.inventory_reason,
  note            text,
  reference       text,
  variant_id      uuid,
  sku             text,
  product_name    text,
  available_delta integer,
  damaged_delta   integer,
  actor_name      text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not private.can_manage_catalog() or p_location_id is null or not private.has_location(p_location_id) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  return query
  select o.id, o.created_at, o.kind, o.reason, o.note, o.reference,
         o.variant_id, v.sku, p.name,
         coalesce(sum(m.delta) filter (where m.bucket = 'available'), 0)::integer,
         coalesce(sum(m.delta) filter (where m.bucket = 'damaged'), 0)::integer,
         pr.display_name
    from public.inventory_operations o
    join public.product_variants v on v.id = o.variant_id
    join public.products p on p.id = v.product_id
    join public.profiles pr on pr.id = o.created_by
    left join public.inventory_movements m on m.operation_id = o.id
   where o.location_id = p_location_id
     and (p_variant_id is null or o.variant_id = p_variant_id)
   group by o.id, v.sku, p.name, pr.display_name
   order by o.created_at desc, o.id
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC: conciliación ledger ↔ balance (solo admin, solo lectura, no corrige).
-- Devuelve únicamente las diferencias; vacío = inventario conciliado.
-- -----------------------------------------------------------------------------
create or replace function public.admin_inventory_reconciliation(p_location_id uuid default null)
returns table (
  variant_id  uuid,
  location_id uuid,
  bucket      public.inventory_bucket,
  balance_qty bigint,
  ledger_qty  bigint,
  difference  bigint,
  issue       text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  return query
  with balance_buckets as (
    select b.variant_id, b.location_id, x.bucket, x.qty::bigint as qty
      from public.inventory_balances b
     cross join lateral (values
       ('available'::public.inventory_bucket, b.available),
       ('reserved'::public.inventory_bucket, b.reserved),
       ('in_transit'::public.inventory_bucket, b.in_transit),
       ('damaged'::public.inventory_bucket, b.damaged)
     ) as x (bucket, qty)
     where p_location_id is null or b.location_id = p_location_id
  ),
  ledger as (
    select m.variant_id, m.location_id, m.bucket, sum(m.delta)::bigint as qty
      from public.inventory_movements m
     where p_location_id is null or m.location_id = p_location_id
     group by m.variant_id, m.location_id, m.bucket
  )
  -- Saldo distinto de la suma del ledger (incluye apertura en cero: 0 = 0).
  select bb.variant_id, bb.location_id, bb.bucket, bb.qty, coalesce(l.qty, 0),
         bb.qty - coalesce(l.qty, 0), 'balance_mismatch'
    from balance_buckets bb
    left join ledger l using (variant_id, location_id, bucket)
   where bb.qty <> coalesce(l.qty, 0)
  union all
  -- Movimientos sin apertura (no debería ocurrir).
  select l.variant_id, l.location_id, l.bucket, null::bigint, l.qty, null::bigint, 'movements_without_balance'
    from ledger l
   where not exists (
     select 1 from public.inventory_balances b
      where b.variant_id = l.variant_id and b.location_id = l.location_id)
  union all
  -- Balance cuyo documento de apertura no corresponde.
  select b.variant_id, b.location_id, null::public.inventory_bucket, null::bigint, null::bigint, null::bigint,
         'invalid_opening_operation'
    from public.inventory_balances b
    join public.inventory_operations o on o.id = b.opening_operation_id
   where (p_location_id is null or b.location_id = p_location_id)
     and (o.kind <> 'opening' or o.variant_id <> b.variant_id or o.location_id <> b.location_id);
end;
$$;

revoke all on function
  public.inventory_open(uuid, uuid, integer, integer, uuid, text),
  public.inventory_adjust(uuid, uuid, public.inventory_bucket, integer, public.inventory_reason, uuid, text, text),
  public.inventory_reclassify(uuid, uuid, public.inventory_bucket, public.inventory_bucket, integer, public.inventory_reason, uuid, text),
  public.inventory_history(uuid, uuid, integer),
  public.admin_inventory_reconciliation(uuid)
from public, anon;
grant execute on function
  public.inventory_open(uuid, uuid, integer, integer, uuid, text),
  public.inventory_adjust(uuid, uuid, public.inventory_bucket, integer, public.inventory_reason, uuid, text, text),
  public.inventory_reclassify(uuid, uuid, public.inventory_bucket, public.inventory_bucket, integer, public.inventory_reason, uuid, text),
  public.inventory_history(uuid, uuid, integer),
  public.admin_inventory_reconciliation(uuid)
to authenticated;
