-- =============================================================================
-- MÓR Commerce · Fase 3B · Proveedores, compras y recepciones (migración 2 de 2)
-- -----------------------------------------------------------------------------
-- Diseño aprobado: docs/PURCHASING-3B-DESIGN.md
--
-- * suppliers: tienda/vendedor concreto (no el marketplace). Admin.
-- * purchase_orders / purchase_order_items: SIN importes. SELECT solo admin.
-- * private.purchase_order_item_costs: costo unitario privado (solo RPC admin).
-- * purchase_receipts (+items) y purchase_receipt_corrections (+items):
--   documentos inmutables. Cada línea genera un documento del inventario de 3A
--   (ledger + balances); no hay un segundo sistema de stock.
-- * operation: solo RPC sanitizadas (sin costos ni totales).
-- * seller / anon: sin acceso.
--
-- ADITIVA: crea objetos nuevos y un CHECK nuevo en inventory_movements (no hay
-- filas con los tipos nuevos). Compatible con el deploy phase-3a-complete.
-- Fuera de alcance: landed cost, tipo de cambio, costo promedio, devoluciones.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Inventario 3A: reglas de los movimientos de compra (CHECK aditivo)
-- -----------------------------------------------------------------------------
alter table public.inventory_movements
  add constraint inventory_movements_purchase_rules check (
    (movement_type <> 'purchase_receipt' or (delta > 0 and bucket in ('available', 'damaged')))
    and (movement_type <> 'purchase_receipt_correction' or (delta < 0 and bucket in ('available', 'damaged')))
  );

-- -----------------------------------------------------------------------------
-- Tipos y secuencias de folio (nunca se reutilizan)
-- -----------------------------------------------------------------------------
create type public.supplier_kind as enum ('aliexpress', 'direct', 'marketplace', 'domestic', 'other');
create type public.purchase_order_status as enum
  ('draft', 'ordered', 'partially_received', 'received', 'closed', 'cancelled');

create sequence private.purchase_order_folio_seq;
create sequence private.purchase_receipt_folio_seq;
create sequence private.purchase_correction_folio_seq;

-- -----------------------------------------------------------------------------
-- suppliers
-- -----------------------------------------------------------------------------
create table public.suppliers (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 120),
  kind       public.supplier_kind,
  url        text check (url is null or (char_length(url) <= 500 and url ~* '^https?://')),
  contact    text check (contact is null or char_length(contact) <= 300),
  notes      text check (notes is null or char_length(notes) <= 2000),
  active     boolean not null default true,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index suppliers_name_key on public.suppliers (lower(btrim(name)));
comment on table public.suppliers is
  'Proveedor = tienda/vendedor concreto (ej. YHPUP); kind = origen (ej. aliexpress). Se desactiva, no se borra.';

create or replace function private.suppliers_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.name := btrim(new.name);
  if tg_op = 'UPDATE' then
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger suppliers_before_write
  before insert or update on public.suppliers
  for each row execute function private.suppliers_before_write();

-- -----------------------------------------------------------------------------
-- purchase_orders (sin importes)
-- -----------------------------------------------------------------------------
create table public.purchase_orders (
  id                      uuid primary key default gen_random_uuid(),
  folio                   text not null unique,
  supplier_id             uuid not null references public.suppliers (id) on delete restrict,
  destination_location_id uuid not null references public.locations (id) on delete restrict,
  currency                char(3) not null check (currency ~ '^[A-Z]{3}$'),
  external_reference      text check (external_reference is null or char_length(external_reference) between 1 and 120),
  order_date              date not null,
  status                  public.purchase_order_status not null default 'draft',
  notes                   text check (notes is null or char_length(notes) <= 2000),
  created_by              uuid not null references public.profiles (id) on delete restrict,
  created_at              timestamptz not null default now(),
  ordered_by              uuid references public.profiles (id) on delete restrict,
  ordered_at              timestamptz,
  closed_by               uuid references public.profiles (id) on delete restrict,
  closed_at               timestamptz,
  close_reason            text check (close_reason is null or char_length(close_reason) between 3 and 500),
  cancelled_by            uuid references public.profiles (id) on delete restrict,
  cancelled_at            timestamptz,
  cancel_reason           text check (cancel_reason is null or char_length(cancel_reason) between 3 and 500),
  updated_at              timestamptz not null default now(),
  constraint purchase_orders_ordered_audit check (
    status in ('draft', 'cancelled') or (ordered_by is not null and ordered_at is not null)),
  constraint purchase_orders_closed_audit check (
    (status = 'closed') = (closed_by is not null and closed_at is not null and close_reason is not null)),
  constraint purchase_orders_cancelled_audit check (
    (status = 'cancelled') = (cancelled_by is not null and cancelled_at is not null and cancel_reason is not null))
);
-- Identidad permanente del pedido externo por proveedor (cancelar no la libera).
create unique index purchase_orders_supplier_reference_key
  on public.purchase_orders (supplier_id, lower(btrim(external_reference)))
  where external_reference is not null;
create index purchase_orders_status_idx on public.purchase_orders (status, destination_location_id);
create index purchase_orders_supplier_idx on public.purchase_orders (supplier_id, created_at desc);
comment on table public.purchase_orders is 'Orden de compra. Sin importes (costos en private). Solo RPC.';

-- -----------------------------------------------------------------------------
-- purchase_order_items (sin importes)
-- -----------------------------------------------------------------------------
create table public.purchase_order_items (
  id                uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders (id) on delete restrict,
  variant_id        uuid not null references public.product_variants (id) on delete restrict,
  quantity_ordered  integer not null check (quantity_ordered between 1 and 100000),
  quantity_received integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint purchase_order_items_received_range check (quantity_received between 0 and quantity_ordered),
  constraint purchase_order_items_one_sku unique (purchase_order_id, variant_id)
);
create index purchase_order_items_variant_idx on public.purchase_order_items (variant_id);
comment on column public.purchase_order_items.quantity_received is
  'Caché transaccional = Σ recibido − Σ corregido (fuente: líneas de recepción/corrección). Ver admin_purchase_reconciliation.';

-- -----------------------------------------------------------------------------
-- Costo unitario privado (esquema private, sin grants a la API)
-- -----------------------------------------------------------------------------
create table private.purchase_order_item_costs (
  purchase_order_item_id uuid primary key references public.purchase_order_items (id) on delete cascade,
  unit_cost_minor        bigint not null check (unit_cost_minor between 0 and 1000000000000),
  updated_by             uuid not null references public.profiles (id) on delete restrict,
  updated_at             timestamptz not null default now()
);
comment on table private.purchase_order_item_costs is
  'Costo unitario de compra (moneda de la orden, unidades menores). Sin fila = no capturado; 0 = conocido en cero.';

-- -----------------------------------------------------------------------------
-- Recepciones (inmutables)
-- -----------------------------------------------------------------------------
create table public.purchase_receipts (
  id                  uuid primary key,
  folio               text not null unique,
  purchase_order_id   uuid not null references public.purchase_orders (id) on delete restrict,
  location_id         uuid not null references public.locations (id) on delete restrict,
  note                text check (note is null or char_length(note) between 1 and 500),
  idempotency_key     uuid not null unique,
  request_fingerprint text not null check (request_fingerprint ~ '^[0-9a-f]{64}$'),
  result              jsonb not null,
  received_by         uuid not null references public.profiles (id) on delete restrict,
  received_at         timestamptz not null default now()
);
create index purchase_receipts_order_idx on public.purchase_receipts (purchase_order_id, received_at);
create index purchase_receipts_location_idx on public.purchase_receipts (location_id, received_at desc);

create table public.purchase_receipt_items (
  id                     uuid primary key default gen_random_uuid(),
  purchase_receipt_id    uuid not null references public.purchase_receipts (id) on delete restrict,
  purchase_order_item_id uuid not null references public.purchase_order_items (id) on delete restrict,
  variant_id             uuid not null references public.product_variants (id) on delete restrict,
  quantity_available     integer not null check (quantity_available >= 0),
  quantity_damaged       integer not null check (quantity_damaged >= 0),
  inventory_operation_id uuid not null unique references public.inventory_operations (id) on delete restrict,
  constraint purchase_receipt_items_positive check (quantity_available + quantity_damaged > 0),
  constraint purchase_receipt_items_one_line unique (purchase_receipt_id, purchase_order_item_id)
);
create index purchase_receipt_items_order_item_idx on public.purchase_receipt_items (purchase_order_item_id);

-- -----------------------------------------------------------------------------
-- Correcciones de recepción (errores de captura; inmutables)
-- -----------------------------------------------------------------------------
create table public.purchase_receipt_corrections (
  id                  uuid primary key,
  folio               text not null unique,
  purchase_receipt_id uuid not null references public.purchase_receipts (id) on delete restrict,
  reason              text not null check (char_length(reason) between 3 and 500),
  idempotency_key     uuid not null unique,
  request_fingerprint text not null check (request_fingerprint ~ '^[0-9a-f]{64}$'),
  result              jsonb not null,
  created_by          uuid not null references public.profiles (id) on delete restrict,
  created_at          timestamptz not null default now()
);
create index purchase_receipt_corrections_receipt_idx on public.purchase_receipt_corrections (purchase_receipt_id);

create table public.purchase_receipt_correction_items (
  id                       uuid primary key default gen_random_uuid(),
  correction_id            uuid not null references public.purchase_receipt_corrections (id) on delete restrict,
  purchase_receipt_item_id uuid not null references public.purchase_receipt_items (id) on delete restrict,
  variant_id               uuid not null references public.product_variants (id) on delete restrict,
  quantity_available       integer not null check (quantity_available >= 0),
  quantity_damaged         integer not null check (quantity_damaged >= 0),
  inventory_operation_id   uuid not null unique references public.inventory_operations (id) on delete restrict,
  constraint purchase_correction_items_positive check (quantity_available + quantity_damaged > 0),
  constraint purchase_correction_items_one_line unique (correction_id, purchase_receipt_item_id)
);
create index purchase_correction_items_receipt_item_idx
  on public.purchase_receipt_correction_items (purchase_receipt_item_id);

-- -----------------------------------------------------------------------------
-- Defensa adicional: anon/authenticated nunca escriben estas tablas; los
-- documentos de recepción/corrección no se modifican por nadie.
-- -----------------------------------------------------------------------------
create or replace function private.purchase_guard_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and tg_table_name in (
    'purchase_receipts', 'purchase_receipt_items',
    'purchase_receipt_corrections', 'purchase_receipt_correction_items'
  ) then
    raise exception 'Las recepciones y sus correcciones son inmutables' using errcode = '42501';
  end if;
  if current_user in ('anon', 'authenticated') then
    raise exception 'Las compras solo cambian mediante operaciones autorizadas' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger purchase_orders_guard before insert or update or delete on public.purchase_orders
  for each row execute function private.purchase_guard_write();
create trigger purchase_order_items_guard before insert or update or delete on public.purchase_order_items
  for each row execute function private.purchase_guard_write();
create trigger purchase_receipts_guard before insert or update or delete on public.purchase_receipts
  for each row execute function private.purchase_guard_write();
create trigger purchase_receipt_items_guard before insert or update or delete on public.purchase_receipt_items
  for each row execute function private.purchase_guard_write();
create trigger purchase_receipt_corrections_guard before insert or update or delete on public.purchase_receipt_corrections
  for each row execute function private.purchase_guard_write();
create trigger purchase_receipt_correction_items_guard before insert or update or delete on public.purchase_receipt_correction_items
  for each row execute function private.purchase_guard_write();

-- -----------------------------------------------------------------------------
-- RLS + grants
-- -----------------------------------------------------------------------------
alter table public.suppliers                         enable row level security;
alter table public.purchase_orders                   enable row level security;
alter table public.purchase_order_items              enable row level security;
alter table public.purchase_receipts                 enable row level security;
alter table public.purchase_receipt_items            enable row level security;
alter table public.purchase_receipt_corrections      enable row level security;
alter table public.purchase_receipt_correction_items enable row level security;
alter table private.purchase_order_item_costs        enable row level security;

create policy suppliers_select_admin on public.suppliers
  for select to authenticated using (private.is_admin());
create policy suppliers_insert_admin on public.suppliers
  for insert to authenticated with check (private.is_admin() and created_by = (select auth.uid()));
create policy suppliers_update_admin on public.suppliers
  for update to authenticated using (private.is_admin()) with check (private.is_admin());

create policy purchase_orders_select_admin on public.purchase_orders
  for select to authenticated using (private.is_admin());
create policy purchase_order_items_select_admin on public.purchase_order_items
  for select to authenticated using (private.is_admin());
create policy purchase_receipts_select_admin on public.purchase_receipts
  for select to authenticated using (private.is_admin());
create policy purchase_receipt_items_select_admin on public.purchase_receipt_items
  for select to authenticated using (private.is_admin());
create policy purchase_receipt_corrections_select_admin on public.purchase_receipt_corrections
  for select to authenticated using (private.is_admin());
create policy purchase_receipt_correction_items_select_admin on public.purchase_receipt_correction_items
  for select to authenticated using (private.is_admin());

revoke all on table
  public.suppliers, public.purchase_orders, public.purchase_order_items,
  public.purchase_receipts, public.purchase_receipt_items,
  public.purchase_receipt_corrections, public.purchase_receipt_correction_items
from public, anon, authenticated;
revoke all on table private.purchase_order_item_costs from public, anon, authenticated;
revoke all on sequence private.purchase_order_folio_seq, private.purchase_receipt_folio_seq,
  private.purchase_correction_folio_seq from public, anon, authenticated;

grant select, insert, update on table public.suppliers to authenticated;
grant select on table
  public.purchase_orders, public.purchase_order_items,
  public.purchase_receipts, public.purchase_receipt_items,
  public.purchase_receipt_corrections, public.purchase_receipt_correction_items
to authenticated;

-- -----------------------------------------------------------------------------
-- Utilidades internas
-- -----------------------------------------------------------------------------
-- Puede recibir en la ubicación: admin, u operation activa con la ubicación asignada.
create or replace function private.can_receive(p_location_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_app_role() in ('admin', 'operation'), false)
     and p_location_id is not null
     and private.has_location(p_location_id)
$$;

-- Cantidad entera 0..100000 desde JSON (número o texto de dígitos; null = 0).
create or replace function private.purchase_qty(p_value jsonb)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text;
begin
  if p_value is null or jsonb_typeof(p_value) = 'null' then
    return 0;
  end if;
  v := case jsonb_typeof(p_value) when 'number' then p_value::text when 'string' then p_value #>> '{}' else null end;
  if v is null or v !~ '^[0-9]{1,6}$' or v::integer > 100000 then
    raise exception 'Cantidad inválida' using errcode = '22023';
  end if;
  return v::integer;
end;
$$;

-- Normaliza [{<id_key>, available, damaged}] → [{id, available, damaged}] ordenado por id.
create or replace function private.purchase_normalize_lines(p_lines jsonb, p_id_key text)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  e jsonb;
  a integer;
  d integer;
  v_out jsonb := '[]'::jsonb;
begin
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Indica al menos una línea con piezas' using errcode = '22023';
  end if;
  if jsonb_array_length(p_lines) > 200 then
    raise exception 'Demasiadas líneas' using errcode = '22023';
  end if;
  for e in select value from jsonb_array_elements(p_lines) loop
    if jsonb_typeof(e) <> 'object'
       or coalesce(e ->> p_id_key, '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'Línea inválida' using errcode = '22023';
    end if;
    a := private.purchase_qty(e -> 'available');
    d := private.purchase_qty(e -> 'damaged');
    if a + d = 0 then
      raise exception 'Cada línea enviada debe tener al menos una pieza' using errcode = '22023';
    end if;
    v_out := v_out || jsonb_build_array(jsonb_build_object('id', lower(e ->> p_id_key), 'available', a, 'damaged', d));
  end loop;
  if (select count(distinct x ->> 'id') from jsonb_array_elements(v_out) x) <> jsonb_array_length(v_out) then
    raise exception 'Una línea está repetida' using errcode = '22023';
  end if;
  return (select jsonb_agg(x order by x ->> 'id') from jsonb_array_elements(v_out) x);
end;
$$;

create or replace function private.purchase_receipt_replay(p_idempotency_key uuid, p_fingerprint text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r public.purchase_receipts%rowtype;
begin
  select * into r from public.purchase_receipts where idempotency_key = p_idempotency_key;
  if not found then
    return null;
  end if;
  if r.received_by <> (select auth.uid()) or r.request_fingerprint <> p_fingerprint then
    raise exception 'Clave de idempotencia reutilizada con otros datos' using errcode = '22023';
  end if;
  return r.result || jsonb_build_object('replayed', true);
end;
$$;

create or replace function private.purchase_correction_replay(p_idempotency_key uuid, p_fingerprint text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r public.purchase_receipt_corrections%rowtype;
begin
  select * into r from public.purchase_receipt_corrections where idempotency_key = p_idempotency_key;
  if not found then
    return null;
  end if;
  if r.created_by <> (select auth.uid()) or r.request_fingerprint <> p_fingerprint then
    raise exception 'Clave de idempotencia reutilizada con otros datos' using errcode = '22023';
  end if;
  return r.result || jsonb_build_object('replayed', true);
end;
$$;

-- Valida encabezado de orden (admin). Devuelve la referencia/notas normalizadas.
create or replace function private.purchase_check_header(
  p_supplier_id uuid, p_destination uuid, p_currency text, p_order_date date
)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_supplier_id is null or not exists (select 1 from public.suppliers where id = p_supplier_id and active) then
    raise exception 'Proveedor inexistente o inactivo' using errcode = '22023';
  end if;
  if p_destination is null or not exists (select 1 from public.locations where id = p_destination and active) then
    raise exception 'Ubicación destino inexistente o inactiva' using errcode = '22023';
  end if;
  -- La estructura acepta cualquier código ISO de 3 letras; la Fase 3B opera MXN y USD (2 decimales).
  if p_currency is null or p_currency not in ('MXN', 'USD') then
    raise exception 'Moneda no admitida (MXN o USD)' using errcode = '22023';
  end if;
  if p_order_date is null or p_order_date > (now() at time zone 'America/Mexico_City')::date + 1 then
    raise exception 'Fecha de pedido inválida' using errcode = '22023';
  end if;
end;
$$;

create or replace function private.purchase_check_variant(p_variant_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.product_variants v join public.products p on p.id = v.product_id
     where v.id = p_variant_id and v.active and p.status <> 'archived'
  ) then
    raise exception 'La variante no existe, está inactiva o su producto está archivado' using errcode = '22023';
  end if;
end;
$$;

create or replace function private.purchase_check_cost(p_cost bigint)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_cost is not null and (p_cost < 0 or p_cost > 1000000000000) then
    raise exception 'Costo unitario inválido' using errcode = '22023';
  end if;
end;
$$;

revoke all on function
  private.can_receive(uuid),
  private.purchase_qty(jsonb),
  private.purchase_normalize_lines(jsonb, text),
  private.purchase_receipt_replay(uuid, text),
  private.purchase_correction_replay(uuid, text),
  private.purchase_check_header(uuid, uuid, text, date),
  private.purchase_check_variant(uuid),
  private.purchase_check_cost(bigint),
  private.purchase_guard_write(),
  private.suppliers_before_write()
from public, anon, authenticated;

-- =============================================================================
-- RPC de administración de órdenes (solo admin)
-- =============================================================================
create or replace function public.admin_purchase_order_create(
  p_supplier_id         uuid,
  p_destination_id      uuid,
  p_currency            text,
  p_order_date          date,
  p_external_reference  text default null,
  p_notes               text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    uuid := gen_random_uuid();
  v_folio text;
  v_ref   text := nullif(btrim(p_external_reference), '');
  v_notes text := nullif(btrim(p_notes), '');
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  perform private.purchase_check_header(p_supplier_id, p_destination_id, upper(btrim(p_currency)), p_order_date);
  v_folio := 'OC-' || lpad(nextval('private.purchase_order_folio_seq')::text, 6, '0');
  insert into public.purchase_orders
    (id, folio, supplier_id, destination_location_id, currency, external_reference, order_date, notes, created_by)
  values
    (v_id, v_folio, p_supplier_id, p_destination_id, upper(btrim(p_currency)), v_ref, p_order_date, v_notes, (select auth.uid()));
  return jsonb_build_object('id', v_id, 'folio', v_folio);
exception when unique_violation then
  raise exception 'Ese pedido externo ya está registrado para este proveedor' using errcode = '23505';
end;
$$;

create or replace function public.admin_purchase_order_update(
  p_order_id            uuid,
  p_supplier_id         uuid,
  p_destination_id      uuid,
  p_currency            text,
  p_order_date          date,
  p_external_reference  text default null,
  p_notes               text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.purchase_order_status;
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  select status into v_status from public.purchase_orders where id = p_order_id for update;
  if not found then
    raise exception 'Orden inexistente' using errcode = 'P0002';
  end if;
  if v_status <> 'draft' then
    raise exception 'Solo se edita una orden en borrador' using errcode = '22023';
  end if;
  perform private.purchase_check_header(p_supplier_id, p_destination_id, upper(btrim(p_currency)), p_order_date);
  update public.purchase_orders
     set supplier_id = p_supplier_id,
         destination_location_id = p_destination_id,
         currency = upper(btrim(p_currency)),
         order_date = p_order_date,
         external_reference = nullif(btrim(p_external_reference), ''),
         notes = nullif(btrim(p_notes), ''),
         updated_at = now()
   where id = p_order_id;
exception when unique_violation then
  raise exception 'Ese pedido externo ya está registrado para este proveedor' using errcode = '23505';
end;
$$;

create or replace function public.admin_purchase_order_add_item(
  p_order_id        uuid,
  p_variant_id      uuid,
  p_quantity        integer,
  p_unit_cost_minor bigint default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.purchase_order_status;
  v_item   uuid := gen_random_uuid();
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  select status into v_status from public.purchase_orders where id = p_order_id for update;
  if not found then
    raise exception 'Orden inexistente' using errcode = 'P0002';
  end if;
  if v_status <> 'draft' then
    raise exception 'Solo se agregan líneas a una orden en borrador' using errcode = '22023';
  end if;
  perform private.purchase_check_variant(p_variant_id);
  if p_quantity is null or p_quantity < 1 or p_quantity > 100000 then
    raise exception 'Cantidad inválida' using errcode = '22023';
  end if;
  perform private.purchase_check_cost(p_unit_cost_minor);
  if exists (select 1 from public.purchase_order_items where purchase_order_id = p_order_id and variant_id = p_variant_id) then
    raise exception 'Ese SKU ya está en la orden; edita esa línea' using errcode = '23505';
  end if;

  insert into public.purchase_order_items (id, purchase_order_id, variant_id, quantity_ordered)
  values (v_item, p_order_id, p_variant_id, p_quantity);
  if p_unit_cost_minor is not null then
    insert into private.purchase_order_item_costs (purchase_order_item_id, unit_cost_minor, updated_by)
    values (v_item, p_unit_cost_minor, (select auth.uid()));
  end if;
  update public.purchase_orders set updated_at = now() where id = p_order_id;
  return v_item;
end;
$$;

create or replace function public.admin_purchase_order_update_item(
  p_item_id         uuid,
  p_quantity        integer,
  p_unit_cost_minor bigint default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order  uuid;
  v_status public.purchase_order_status;
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  select purchase_order_id into v_order from public.purchase_order_items where id = p_item_id;
  if not found then
    raise exception 'Línea inexistente' using errcode = 'P0002';
  end if;
  select status into v_status from public.purchase_orders where id = v_order for update;
  if v_status <> 'draft' then
    raise exception 'Solo se editan líneas de una orden en borrador' using errcode = '22023';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 100000 then
    raise exception 'Cantidad inválida' using errcode = '22023';
  end if;
  perform private.purchase_check_cost(p_unit_cost_minor);

  update public.purchase_order_items set quantity_ordered = p_quantity, updated_at = now() where id = p_item_id;
  if p_unit_cost_minor is null then
    delete from private.purchase_order_item_costs where purchase_order_item_id = p_item_id;
  else
    insert into private.purchase_order_item_costs (purchase_order_item_id, unit_cost_minor, updated_by, updated_at)
    values (p_item_id, p_unit_cost_minor, (select auth.uid()), now())
    on conflict (purchase_order_item_id)
    do update set unit_cost_minor = excluded.unit_cost_minor, updated_by = excluded.updated_by, updated_at = now();
  end if;
  update public.purchase_orders set updated_at = now() where id = v_order;
end;
$$;

create or replace function public.admin_purchase_order_remove_item(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order  uuid;
  v_status public.purchase_order_status;
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  select purchase_order_id into v_order from public.purchase_order_items where id = p_item_id;
  if not found then
    raise exception 'Línea inexistente' using errcode = 'P0002';
  end if;
  select status into v_status from public.purchase_orders where id = v_order for update;
  if v_status <> 'draft' then
    raise exception 'Solo se quitan líneas de una orden en borrador' using errcode = '22023';
  end if;
  delete from public.purchase_order_items where id = p_item_id;
  update public.purchase_orders set updated_at = now() where id = v_order;
end;
$$;

create or replace function public.admin_purchase_order_confirm(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.purchase_orders%rowtype;
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  select * into o from public.purchase_orders where id = p_order_id for update;
  if not found then
    raise exception 'Orden inexistente' using errcode = 'P0002';
  end if;
  if o.status = 'ordered' then
    return jsonb_build_object('status', o.status, 'already', true);
  end if;
  if o.status <> 'draft' then
    raise exception 'Solo se confirma una orden en borrador' using errcode = '22023';
  end if;
  if not exists (select 1 from public.purchase_order_items where purchase_order_id = p_order_id) then
    raise exception 'La orden no tiene líneas' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.purchase_order_items i
     where i.purchase_order_id = p_order_id
       and not exists (select 1 from private.purchase_order_item_costs c where c.purchase_order_item_id = i.id)
  ) then
    raise exception 'Captura el costo unitario de todas las líneas (puede ser 0)' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.purchase_order_items i
      join public.product_variants v on v.id = i.variant_id
      join public.products p on p.id = v.product_id
     where i.purchase_order_id = p_order_id and (not v.active or p.status = 'archived')
  ) then
    raise exception 'Hay variantes inactivas o de productos archivados en la orden' using errcode = '22023';
  end if;
  if not exists (select 1 from public.suppliers where id = o.supplier_id and active) then
    raise exception 'El proveedor está inactivo' using errcode = '22023';
  end if;

  update public.purchase_orders
     set status = 'ordered', ordered_by = (select auth.uid()), ordered_at = now(), updated_at = now()
   where id = p_order_id;
  return jsonb_build_object('status', 'ordered', 'already', false);
end;
$$;

create or replace function public.admin_purchase_order_cancel(p_order_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o        public.purchase_orders%rowtype;
  v_reason text := nullif(btrim(p_reason), '');
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  select * into o from public.purchase_orders where id = p_order_id for update;
  if not found then
    raise exception 'Orden inexistente' using errcode = 'P0002';
  end if;
  if o.status = 'cancelled' then
    return jsonb_build_object('status', o.status, 'already', true);
  end if;
  if v_reason is null or char_length(v_reason) < 3 or char_length(v_reason) > 500 then
    raise exception 'Indica el motivo de la cancelación' using errcode = '22023';
  end if;
  if o.status not in ('draft', 'ordered')
     or exists (select 1 from public.purchase_receipts where purchase_order_id = p_order_id) then
    raise exception 'No se puede cancelar: la orden ya tiene recepciones. Ciérrala con motivo si no llegará el resto' using errcode = '22023';
  end if;
  update public.purchase_orders
     set status = 'cancelled', cancelled_by = (select auth.uid()), cancelled_at = now(),
         cancel_reason = v_reason, updated_at = now()
   where id = p_order_id;
  return jsonb_build_object('status', 'cancelled', 'already', false);
end;
$$;

create or replace function public.admin_purchase_order_close(p_order_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o        public.purchase_orders%rowtype;
  v_reason text := nullif(btrim(p_reason), '');
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  select * into o from public.purchase_orders where id = p_order_id for update;
  if not found then
    raise exception 'Orden inexistente' using errcode = 'P0002';
  end if;
  if o.status = 'closed' then
    return jsonb_build_object('status', o.status, 'already', true);
  end if;
  if o.status <> 'partially_received' then
    raise exception 'Solo se cierra una orden parcialmente recibida' using errcode = '22023';
  end if;
  if v_reason is null or char_length(v_reason) < 3 or char_length(v_reason) > 500 then
    raise exception 'Indica el motivo del cierre' using errcode = '22023';
  end if;
  update public.purchase_orders
     set status = 'closed', closed_by = (select auth.uid()), closed_at = now(),
         close_reason = v_reason, updated_at = now()
   where id = p_order_id;
  return jsonb_build_object('status', 'closed', 'already', false);
end;
$$;

-- Lista para admin con totales calculados en la base.
create or replace function public.admin_purchase_orders(
  p_status      public.purchase_order_status default null,
  p_supplier_id uuid default null,
  p_search      text default null
)
returns table (
  id                 uuid,
  folio              text,
  status             public.purchase_order_status,
  supplier_id        uuid,
  supplier_name      text,
  supplier_kind      public.supplier_kind,
  destination_name   text,
  currency           text,
  external_reference text,
  order_date         date,
  created_at         timestamptz,
  line_count         integer,
  units_ordered      integer,
  units_received     integer,
  subtotal_minor     bigint,
  lines_without_cost integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_search text := nullif(btrim(p_search), '');
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return query
  select o.id, o.folio, o.status, s.id, s.name, s.kind, l.name, o.currency::text, o.external_reference,
         o.order_date, o.created_at,
         count(i.id)::integer,
         coalesce(sum(i.quantity_ordered), 0)::integer,
         coalesce(sum(i.quantity_received), 0)::integer,
         coalesce(sum(i.quantity_ordered::bigint * c.unit_cost_minor), 0)::bigint,
         count(i.id) filter (where i.id is not null and c.purchase_order_item_id is null)::integer
    from public.purchase_orders o
    join public.suppliers s on s.id = o.supplier_id
    join public.locations l on l.id = o.destination_location_id
    left join public.purchase_order_items i on i.purchase_order_id = o.id
    left join private.purchase_order_item_costs c on c.purchase_order_item_id = i.id
   where (p_status is null or o.status = p_status)
     and (p_supplier_id is null or o.supplier_id = p_supplier_id)
     and (v_search is null or o.folio ilike '%' || v_search || '%' or o.external_reference ilike '%' || v_search || '%')
   group by o.id, s.id, l.name
   order by o.created_at desc
   limit 500;
end;
$$;

-- Detalle completo (admin): encabezado, líneas con costo, recepciones y correcciones.
create or replace function public.admin_purchase_order_detail(p_order_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'id', o.id, 'folio', o.folio, 'status', o.status, 'currency', o.currency,
    'external_reference', o.external_reference, 'order_date', o.order_date, 'notes', o.notes,
    'supplier', jsonb_build_object('id', s.id, 'name', s.name, 'kind', s.kind, 'active', s.active),
    'destination', jsonb_build_object('id', l.id, 'code', l.code, 'name', l.name),
    'created_at', o.created_at, 'created_by_name', pc.display_name,
    'ordered_at', o.ordered_at, 'ordered_by_name', po.display_name,
    'closed_at', o.closed_at, 'close_reason', o.close_reason,
    'cancelled_at', o.cancelled_at, 'cancel_reason', o.cancel_reason,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'variant_id', i.variant_id, 'sku', v.sku, 'product_name', p.name,
        'finish', v.finish, 'size', v.size,
        'quantity_ordered', i.quantity_ordered, 'quantity_received', i.quantity_received,
        'pending', i.quantity_ordered - i.quantity_received,
        'unit_cost_minor', c.unit_cost_minor,
        'subtotal_minor', i.quantity_ordered::bigint * c.unit_cost_minor
      ) order by p.name, v.sku)
        from public.purchase_order_items i
        join public.product_variants v on v.id = i.variant_id
        join public.products p on p.id = v.product_id
        left join private.purchase_order_item_costs c on c.purchase_order_item_id = i.id
       where i.purchase_order_id = o.id), '[]'::jsonb),
    'subtotal_minor', (
      select coalesce(sum(i.quantity_ordered::bigint * c.unit_cost_minor), 0)
        from public.purchase_order_items i
        left join private.purchase_order_item_costs c on c.purchase_order_item_id = i.id
       where i.purchase_order_id = o.id),
    'receipts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'folio', r.folio, 'received_at', r.received_at, 'received_by_name', pr.display_name,
        'note', r.note,
        'items', (
          select jsonb_agg(jsonb_build_object(
            'id', ri.id, 'sku', v.sku, 'product_name', p.name,
            'quantity_available', ri.quantity_available, 'quantity_damaged', ri.quantity_damaged,
            'corrected_available', coalesce((select sum(ci.quantity_available) from public.purchase_receipt_correction_items ci where ci.purchase_receipt_item_id = ri.id), 0),
            'corrected_damaged', coalesce((select sum(ci.quantity_damaged) from public.purchase_receipt_correction_items ci where ci.purchase_receipt_item_id = ri.id), 0)
          ) order by v.sku)
            from public.purchase_receipt_items ri
            join public.product_variants v on v.id = ri.variant_id
            join public.products p on p.id = v.product_id
           where ri.purchase_receipt_id = r.id),
        'corrections', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', cr.id, 'folio', cr.folio, 'reason', cr.reason, 'created_at', cr.created_at,
            'created_by_name', pcr.display_name,
            'items', (
              select jsonb_agg(jsonb_build_object(
                'sku', v.sku, 'quantity_available', ci.quantity_available, 'quantity_damaged', ci.quantity_damaged
              ) order by v.sku)
                from public.purchase_receipt_correction_items ci
                join public.product_variants v on v.id = ci.variant_id
               where ci.correction_id = cr.id)
          ) order by cr.created_at)
            from public.purchase_receipt_corrections cr
            join public.profiles pcr on pcr.id = cr.created_by
           where cr.purchase_receipt_id = r.id), '[]'::jsonb)
      ) order by r.received_at)
        from public.purchase_receipts r
        join public.profiles pr on pr.id = r.received_by
       where r.purchase_order_id = o.id), '[]'::jsonb)
  )
    into v
    from public.purchase_orders o
    join public.suppliers s on s.id = o.supplier_id
    join public.locations l on l.id = o.destination_location_id
    join public.profiles pc on pc.id = o.created_by
    left join public.profiles po on po.id = o.ordered_by
   where o.id = p_order_id;
  return v;
end;
$$;

-- =============================================================================
-- RPC de recepción (admin u operation con la ubicación destino) — SIN costos
-- =============================================================================
create or replace function public.receiving_orders(p_location_id uuid)
returns table (
  id                 uuid,
  folio              text,
  status             public.purchase_order_status,
  order_date         date,
  ordered_at         timestamptz,
  supplier_name      text,
  supplier_kind      public.supplier_kind,
  external_reference text,
  line_count         integer,
  units_ordered      integer,
  units_received     integer,
  units_pending      integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not private.can_receive(p_location_id) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return query
  select o.id, o.folio, o.status, o.order_date, o.ordered_at, s.name, s.kind, o.external_reference,
         count(i.id)::integer,
         sum(i.quantity_ordered)::integer,
         sum(i.quantity_received)::integer,
         sum(i.quantity_ordered - i.quantity_received)::integer
    from public.purchase_orders o
    join public.suppliers s on s.id = o.supplier_id
    join public.purchase_order_items i on i.purchase_order_id = o.id
   where o.destination_location_id = p_location_id
     and o.status in ('ordered', 'partially_received')
   group by o.id, s.name, s.kind
   order by o.ordered_at, o.folio;
end;
$$;

create or replace function public.receiving_order_lines(p_order_id uuid)
returns table (
  order_id           uuid,
  order_folio        text,
  order_status       public.purchase_order_status,
  supplier_name      text,
  external_reference text,
  location_id        uuid,
  location_name      text,
  item_id            uuid,
  variant_id         uuid,
  sku                text,
  product_name       text,
  finish             text,
  size               text,
  unit               public.product_unit,
  image_path         text,
  quantity_ordered   integer,
  quantity_received  integer,
  quantity_pending   integer,
  counted            boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_dest   uuid;
  v_status public.purchase_order_status;
begin
  select destination_location_id, status into v_dest, v_status from public.purchase_orders where id = p_order_id;
  if not found or not private.can_receive(v_dest) or v_status in ('draft', 'cancelled') then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return query
  select o.id, o.folio, o.status, s.name, o.external_reference, l.id, l.name,
         i.id, v.id, v.sku, p.name, v.finish, v.size, p.unit,
         (select pi.storage_path from public.product_images pi
           where pi.product_id = p.id order by pi.is_primary desc, pi.sort_order limit 1),
         i.quantity_ordered, i.quantity_received, i.quantity_ordered - i.quantity_received,
         exists (select 1 from public.inventory_balances b where b.variant_id = v.id and b.location_id = l.id)
    from public.purchase_orders o
    join public.suppliers s on s.id = o.supplier_id
    join public.locations l on l.id = o.destination_location_id
    join public.purchase_order_items i on i.purchase_order_id = o.id
    join public.product_variants v on v.id = i.variant_id
    join public.products p on p.id = v.product_id
   where o.id = p_order_id
   order by p.name, v.sku;
end;
$$;

-- Recepción física (parcial o completa). Una sola transacción.
create or replace function public.purchase_receive(
  p_order_id        uuid,
  p_lines           jsonb,
  p_idempotency_key uuid,
  p_note            text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor        uuid := (select auth.uid());
  v_note         text := nullif(btrim(p_note), '');
  v_order        public.purchase_orders%rowtype;
  v_lines        jsonb;
  v_fp           text;
  v_replay       jsonb;
  v_receipt_id   uuid := gen_random_uuid();
  v_folio        text;
  v_loc_name     text;
  v_line         record;
  v_item         public.purchase_order_items%rowtype;
  v_bal          public.inventory_balances%rowtype;
  v_op_id        uuid;
  v_mov          bigint;
  v_now          timestamptz := now();
  v_result_lines jsonb := '[]'::jsonb;
  v_pending      integer;
  v_total_now    integer := 0;
  v_total_av     integer := 0;
  v_total_dm     integer := 0;
  v_status       public.purchase_order_status;
  v_result       jsonb;
  v_inserted     uuid;
begin
  if v_actor is null or coalesce(private.current_app_role() not in ('admin', 'operation'), true) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_order_id is null or p_idempotency_key is null then
    raise exception 'Datos incompletos' using errcode = '22023';
  end if;
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'La nota admite hasta 500 caracteres' using errcode = '22023';
  end if;
  v_lines := private.purchase_normalize_lines(p_lines, 'item_id');

  select * into v_order from public.purchase_orders where id = p_order_id;
  if not found then
    raise exception 'Orden inexistente' using errcode = 'P0002';
  end if;
  if not private.can_receive(v_order.destination_location_id) then
    raise exception 'No tienes asignada esta ubicación' using errcode = '42501';
  end if;

  v_fp := private.inventory_fingerprint(jsonb_build_object(
    'kind', 'purchase_receipt', 'order', p_order_id, 'lines', v_lines, 'note', v_note));
  v_replay := private.purchase_receipt_replay(p_idempotency_key, v_fp);
  if v_replay is not null then
    return v_replay;
  end if;

  -- Bloqueo de la orden: serializa recepciones y correcciones de esta orden.
  select * into v_order from public.purchase_orders where id = p_order_id for update;
  v_replay := private.purchase_receipt_replay(p_idempotency_key, v_fp);
  if v_replay is not null then
    return v_replay;
  end if;
  if v_order.status not in ('ordered', 'partially_received') then
    raise exception 'Esta orden no admite recepciones (estado: %)', v_order.status using errcode = '22023';
  end if;
  select name into v_loc_name from public.locations where id = v_order.destination_location_id;

  -- Líneas de la orden (bloqueadas en orden de id) y validación de pendientes.
  for v_line in
    select (x ->> 'id')::uuid as id, (x ->> 'available')::integer as available, (x ->> 'damaged')::integer as damaged
      from jsonb_array_elements(v_lines) x
     order by 1
  loop
    select * into v_item from public.purchase_order_items
     where id = v_line.id and purchase_order_id = p_order_id
       for update;
    if not found then
      raise exception 'Una línea no pertenece a esta orden' using errcode = '22023';
    end if;
    if v_item.quantity_received + v_line.available + v_line.damaged > v_item.quantity_ordered then
      raise exception 'El SKU % solo tiene % pendientes por recibir',
        (select sku from public.product_variants where id = v_item.variant_id),
        v_item.quantity_ordered - v_item.quantity_received
        using errcode = '23514';
    end if;
    v_total_now := v_total_now + v_line.available + v_line.damaged;
    v_total_av := v_total_av + v_line.available;
    v_total_dm := v_total_dm + v_line.damaged;
    v_result_lines := v_result_lines || jsonb_build_array(jsonb_build_object(
      'item_id', v_item.id,
      'sku', (select sku from public.product_variants where id = v_item.variant_id),
      'available', v_line.available, 'damaged', v_line.damaged,
      'quantity_ordered', v_item.quantity_ordered,
      'quantity_received', v_item.quantity_received + v_line.available + v_line.damaged,
      'quantity_pending', v_item.quantity_ordered - v_item.quantity_received - v_line.available - v_line.damaged));
  end loop;

  -- Existencias: deben estar contadas (apertura) y se bloquean por variante.
  for v_line in
    select i.variant_id, v.sku
      from jsonb_array_elements(v_lines) x
      join public.purchase_order_items i on i.id = (x ->> 'id')::uuid
      join public.product_variants v on v.id = i.variant_id
     order by i.variant_id
  loop
    perform 1 from public.inventory_balances
     where variant_id = v_line.variant_id and location_id = v_order.destination_location_id
       for update;
    if not found then
      raise exception 'Antes de recibir esta mercancía, registra el inventario inicial de % en %.', v_line.sku, v_loc_name
        using errcode = 'P0002';
    end if;
  end loop;

  select sum(quantity_ordered - quantity_received) into v_pending
    from public.purchase_order_items where purchase_order_id = p_order_id;
  v_status := case when v_pending - v_total_now = 0 then 'received' else 'partially_received' end;
  v_folio := 'RC-' || lpad(nextval('private.purchase_receipt_folio_seq')::text, 6, '0');
  v_result := jsonb_build_object(
    'receipt_id', v_receipt_id, 'folio', v_folio, 'order_id', p_order_id, 'order_folio', v_order.folio,
    'status', v_status, 'location_name', v_loc_name,
    'total_available', v_total_av, 'total_damaged', v_total_dm, 'lines', v_result_lines);

  insert into public.purchase_receipts
    (id, folio, purchase_order_id, location_id, note, idempotency_key, request_fingerprint, result, received_by, received_at)
  values
    (v_receipt_id, v_folio, p_order_id, v_order.destination_location_id, v_note, p_idempotency_key, v_fp, v_result, v_actor, v_now)
  on conflict (idempotency_key) do nothing
  returning id into v_inserted;
  if v_inserted is null then
    return private.purchase_receipt_replay(p_idempotency_key, v_fp);
  end if;

  for v_line in
    select (x ->> 'id')::uuid as id, (x ->> 'available')::integer as available, (x ->> 'damaged')::integer as damaged
      from jsonb_array_elements(v_lines) x
     order by 1
  loop
    select * into v_item from public.purchase_order_items where id = v_line.id;
    select * into v_bal from public.inventory_balances
     where variant_id = v_item.variant_id and location_id = v_order.destination_location_id;
    v_bal.available := v_bal.available + v_line.available;
    v_bal.damaged := v_bal.damaged + v_line.damaged;

    insert into public.inventory_operations
      (kind, variant_id, location_id, reason, note, reference, idempotency_key, request_fingerprint, result, created_by, created_at)
    values
      ('purchase_receipt', v_item.variant_id, v_order.destination_location_id, 'purchase_receipt', v_note,
       v_folio || ' · ' || v_order.folio,
       md5(p_idempotency_key::text || ':' || v_item.id::text)::uuid,
       private.inventory_fingerprint(jsonb_build_object('receipt', v_receipt_id, 'item', v_item.id,
         'available', v_line.available, 'damaged', v_line.damaged)),
       private.inventory_balance_json(v_bal), v_actor, v_now)
    returning id into v_op_id;

    if v_line.available > 0 then
      insert into public.inventory_movements
        (operation_id, variant_id, location_id, movement_type, bucket, delta, reason, idempotency_key, created_by, created_at)
      values
        (v_op_id, v_item.variant_id, v_order.destination_location_id, 'purchase_receipt', 'available', v_line.available,
         'purchase_receipt', md5(p_idempotency_key::text || ':' || v_item.id::text)::uuid, v_actor, v_now)
      returning id into v_mov;
    end if;
    if v_line.damaged > 0 then
      insert into public.inventory_movements
        (operation_id, variant_id, location_id, movement_type, bucket, delta, reason, idempotency_key, created_by, created_at)
      values
        (v_op_id, v_item.variant_id, v_order.destination_location_id, 'purchase_receipt', 'damaged', v_line.damaged,
         'purchase_receipt', md5(p_idempotency_key::text || ':' || v_item.id::text)::uuid, v_actor, v_now)
      returning id into v_mov;
    end if;

    update public.inventory_balances
       set available = available + v_line.available,
           damaged = damaged + v_line.damaged,
           last_movement_id = v_mov,
           updated_at = v_now
     where variant_id = v_item.variant_id and location_id = v_order.destination_location_id;

    insert into public.purchase_receipt_items
      (purchase_receipt_id, purchase_order_item_id, variant_id, quantity_available, quantity_damaged, inventory_operation_id)
    values
      (v_receipt_id, v_item.id, v_item.variant_id, v_line.available, v_line.damaged, v_op_id);

    update public.purchase_order_items
       set quantity_received = quantity_received + v_line.available + v_line.damaged, updated_at = v_now
     where id = v_item.id;
  end loop;

  update public.purchase_orders set status = v_status, updated_at = v_now where id = p_order_id;
  return v_result || jsonb_build_object('replayed', false);
end;
$$;

-- Corrección de una recepción (error de captura). Solo admin. Compensatoria.
create or replace function public.purchase_receipt_correct(
  p_receipt_id      uuid,
  p_lines           jsonb,
  p_reason          text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor        uuid := (select auth.uid());
  v_reason       text := nullif(btrim(p_reason), '');
  v_receipt      public.purchase_receipts%rowtype;
  v_order        public.purchase_orders%rowtype;
  v_lines        jsonb;
  v_fp           text;
  v_replay       jsonb;
  v_corr_id      uuid := gen_random_uuid();
  v_folio        text;
  v_line         record;
  v_ri           public.purchase_receipt_items%rowtype;
  v_bal          public.inventory_balances%rowtype;
  v_rem_av       integer;
  v_rem_dm       integer;
  v_op_id        uuid;
  v_mov          bigint;
  v_now          timestamptz := now();
  v_total        integer := 0;
  v_received     integer;
  v_ordered      integer;
  v_status       public.purchase_order_status;
  v_result_lines jsonb := '[]'::jsonb;
  v_result       jsonb;
  v_inserted     uuid;
begin
  if v_actor is null or not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_receipt_id is null or p_idempotency_key is null then
    raise exception 'Datos incompletos' using errcode = '22023';
  end if;
  if v_reason is null or char_length(v_reason) < 3 or char_length(v_reason) > 500 then
    raise exception 'Indica el motivo de la corrección' using errcode = '22023';
  end if;
  v_lines := private.purchase_normalize_lines(p_lines, 'receipt_item_id');

  select * into v_receipt from public.purchase_receipts where id = p_receipt_id;
  if not found then
    raise exception 'Recepción inexistente' using errcode = 'P0002';
  end if;

  v_fp := private.inventory_fingerprint(jsonb_build_object(
    'kind', 'purchase_receipt_correction', 'receipt', p_receipt_id, 'lines', v_lines, 'reason', v_reason));
  v_replay := private.purchase_correction_replay(p_idempotency_key, v_fp);
  if v_replay is not null then
    return v_replay;
  end if;

  select * into v_order from public.purchase_orders where id = v_receipt.purchase_order_id for update;
  v_replay := private.purchase_correction_replay(p_idempotency_key, v_fp);
  if v_replay is not null then
    return v_replay;
  end if;

  -- Validación por bucket contra el neto aún no corregido de cada línea original.
  for v_line in
    select (x ->> 'id')::uuid as id, (x ->> 'available')::integer as available, (x ->> 'damaged')::integer as damaged
      from jsonb_array_elements(v_lines) x
     order by 1
  loop
    select * into v_ri from public.purchase_receipt_items where id = v_line.id and purchase_receipt_id = p_receipt_id;
    if not found then
      raise exception 'Una línea no pertenece a esta recepción' using errcode = '22023';
    end if;
    perform 1 from public.purchase_order_items where id = v_ri.purchase_order_item_id for update;
    select v_ri.quantity_available - coalesce(sum(ci.quantity_available), 0),
           v_ri.quantity_damaged - coalesce(sum(ci.quantity_damaged), 0)
      into v_rem_av, v_rem_dm
      from public.purchase_receipt_correction_items ci
     where ci.purchase_receipt_item_id = v_ri.id;
    if v_line.available > v_rem_av or v_line.damaged > v_rem_dm then
      raise exception 'La corrección excede lo recibido aún no corregido del SKU % (disponible %, dañado %)',
        (select sku from public.product_variants where id = v_ri.variant_id), v_rem_av, v_rem_dm
        using errcode = '23514';
    end if;
    v_total := v_total + v_line.available + v_line.damaged;
  end loop;

  -- Existencias por variante: la compensación no puede dejar negativos.
  for v_line in
    select ri.variant_id, v.sku,
           (x ->> 'available')::integer as available, (x ->> 'damaged')::integer as damaged
      from jsonb_array_elements(v_lines) x
      join public.purchase_receipt_items ri on ri.id = (x ->> 'id')::uuid
      join public.product_variants v on v.id = ri.variant_id
     order by ri.variant_id
  loop
    select * into v_bal from public.inventory_balances
     where variant_id = v_line.variant_id and location_id = v_receipt.location_id
       for update;
    if not found or v_bal.available < v_line.available or v_bal.damaged < v_line.damaged then
      raise exception 'La corrección dejaría existencias negativas del SKU %', v_line.sku using errcode = '23514';
    end if;
  end loop;

  select sum(quantity_received), sum(quantity_ordered) into v_received, v_ordered
    from public.purchase_order_items where purchase_order_id = v_order.id;
  v_received := v_received - v_total;
  v_status := case
    when v_order.status = 'closed' then 'closed'
    when v_received = 0 then 'ordered'
    when v_received = v_ordered then 'received'
    else 'partially_received'
  end;
  v_folio := 'CR-' || lpad(nextval('private.purchase_correction_folio_seq')::text, 6, '0');

  for v_line in
    select (x ->> 'id')::uuid as id, (x ->> 'available')::integer as available, (x ->> 'damaged')::integer as damaged
      from jsonb_array_elements(v_lines) x
     order by 1
  loop
    select * into v_ri from public.purchase_receipt_items where id = v_line.id;
    v_result_lines := v_result_lines || jsonb_build_array(jsonb_build_object(
      'receipt_item_id', v_ri.id, 'sku', (select sku from public.product_variants where id = v_ri.variant_id),
      'available', v_line.available, 'damaged', v_line.damaged));
  end loop;
  v_result := jsonb_build_object(
    'correction_id', v_corr_id, 'folio', v_folio, 'receipt_folio', v_receipt.folio, 'order_id', v_order.id,
    'order_folio', v_order.folio, 'status', v_status, 'lines', v_result_lines);

  insert into public.purchase_receipt_corrections
    (id, folio, purchase_receipt_id, reason, idempotency_key, request_fingerprint, result, created_by, created_at)
  values
    (v_corr_id, v_folio, p_receipt_id, v_reason, p_idempotency_key, v_fp, v_result, v_actor, v_now)
  on conflict (idempotency_key) do nothing
  returning id into v_inserted;
  if v_inserted is null then
    return private.purchase_correction_replay(p_idempotency_key, v_fp);
  end if;

  for v_line in
    select (x ->> 'id')::uuid as id, (x ->> 'available')::integer as available, (x ->> 'damaged')::integer as damaged
      from jsonb_array_elements(v_lines) x
     order by 1
  loop
    select * into v_ri from public.purchase_receipt_items where id = v_line.id;
    select * into v_bal from public.inventory_balances
     where variant_id = v_ri.variant_id and location_id = v_receipt.location_id;
    v_bal.available := v_bal.available - v_line.available;
    v_bal.damaged := v_bal.damaged - v_line.damaged;

    insert into public.inventory_operations
      (kind, variant_id, location_id, reason, note, reference, idempotency_key, request_fingerprint, result, created_by, created_at)
    values
      ('purchase_receipt_correction', v_ri.variant_id, v_receipt.location_id, 'receipt_correction', v_reason,
       v_folio || ' · ' || v_receipt.folio,
       md5(p_idempotency_key::text || ':' || v_ri.id::text)::uuid,
       private.inventory_fingerprint(jsonb_build_object('correction', v_corr_id, 'receipt_item', v_ri.id,
         'available', v_line.available, 'damaged', v_line.damaged)),
       private.inventory_balance_json(v_bal), v_actor, v_now)
    returning id into v_op_id;

    if v_line.available > 0 then
      insert into public.inventory_movements
        (operation_id, variant_id, location_id, movement_type, bucket, delta, reason, idempotency_key, created_by, created_at)
      values
        (v_op_id, v_ri.variant_id, v_receipt.location_id, 'purchase_receipt_correction', 'available', -v_line.available,
         'receipt_correction', md5(p_idempotency_key::text || ':' || v_ri.id::text)::uuid, v_actor, v_now)
      returning id into v_mov;
    end if;
    if v_line.damaged > 0 then
      insert into public.inventory_movements
        (operation_id, variant_id, location_id, movement_type, bucket, delta, reason, idempotency_key, created_by, created_at)
      values
        (v_op_id, v_ri.variant_id, v_receipt.location_id, 'purchase_receipt_correction', 'damaged', -v_line.damaged,
         'receipt_correction', md5(p_idempotency_key::text || ':' || v_ri.id::text)::uuid, v_actor, v_now)
      returning id into v_mov;
    end if;

    update public.inventory_balances
       set available = available - v_line.available,
           damaged = damaged - v_line.damaged,
           last_movement_id = v_mov,
           updated_at = v_now
     where variant_id = v_ri.variant_id and location_id = v_receipt.location_id;

    insert into public.purchase_receipt_correction_items
      (correction_id, purchase_receipt_item_id, variant_id, quantity_available, quantity_damaged, inventory_operation_id)
    values
      (v_corr_id, v_ri.id, v_ri.variant_id, v_line.available, v_line.damaged, v_op_id);

    update public.purchase_order_items
       set quantity_received = quantity_received - v_line.available - v_line.damaged, updated_at = v_now
     where id = v_ri.purchase_order_item_id;
  end loop;

  -- Excepción de auditoría: el estado derivado se recalcula (no es una transición manual).
  update public.purchase_orders set status = v_status, updated_at = v_now where id = v_order.id;
  return v_result || jsonb_build_object('replayed', false);
end;
$$;

-- Historial de recepciones (sin costos).
create or replace function public.receipt_history(
  p_location_id uuid,
  p_order_id    uuid default null,
  p_limit       integer default 50
)
returns table (
  receipt_id          uuid,
  receipt_folio       text,
  received_at         timestamptz,
  received_by_name    text,
  note                text,
  order_id            uuid,
  order_folio         text,
  supplier_name       text,
  external_reference  text,
  location_name       text,
  sku                 text,
  product_name        text,
  quantity_available  integer,
  quantity_damaged    integer,
  corrected_available integer,
  corrected_damaged   integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not private.can_receive(p_location_id) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return query
  with recent as (
    select r.id
      from public.purchase_receipts r
     where r.location_id = p_location_id
       and (p_order_id is null or r.purchase_order_id = p_order_id)
     order by r.received_at desc
     limit least(greatest(coalesce(p_limit, 50), 1), 200)
  )
  select r.id, r.folio, r.received_at, pr.display_name, r.note, o.id, o.folio, s.name, o.external_reference, l.name,
         v.sku, p.name, ri.quantity_available, ri.quantity_damaged,
         coalesce((select sum(ci.quantity_available) from public.purchase_receipt_correction_items ci where ci.purchase_receipt_item_id = ri.id), 0)::integer,
         coalesce((select sum(ci.quantity_damaged) from public.purchase_receipt_correction_items ci where ci.purchase_receipt_item_id = ri.id), 0)::integer
    from recent
    join public.purchase_receipts r on r.id = recent.id
    join public.purchase_orders o on o.id = r.purchase_order_id
    join public.suppliers s on s.id = o.supplier_id
    join public.locations l on l.id = r.location_id
    join public.profiles pr on pr.id = r.received_by
    join public.purchase_receipt_items ri on ri.purchase_receipt_id = r.id
    join public.product_variants v on v.id = ri.variant_id
    join public.products p on p.id = v.product_id
   order by r.received_at desc, v.sku;
end;
$$;

-- Conciliación de compras (solo admin, lectura, no corrige).
create or replace function public.admin_purchase_reconciliation()
returns table (
  purchase_order_id uuid,
  folio             text,
  reference_id      uuid,
  issue             text,
  expected          bigint,
  actual            bigint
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
  -- 1. Caché quantity_received ≠ Σ recibido − Σ corregido.
  select o.id, o.folio, i.id, 'received_cache_mismatch',
         (coalesce((select sum(ri.quantity_available + ri.quantity_damaged) from public.purchase_receipt_items ri
                     where ri.purchase_order_item_id = i.id), 0)
          - coalesce((select sum(ci.quantity_available + ci.quantity_damaged)
                        from public.purchase_receipt_correction_items ci
                        join public.purchase_receipt_items ri on ri.id = ci.purchase_receipt_item_id
                       where ri.purchase_order_item_id = i.id), 0))::bigint,
         i.quantity_received::bigint
    from public.purchase_order_items i
    join public.purchase_orders o on o.id = i.purchase_order_id
   where i.quantity_received <>
         coalesce((select sum(ri.quantity_available + ri.quantity_damaged) from public.purchase_receipt_items ri
                    where ri.purchase_order_item_id = i.id), 0)
         - coalesce((select sum(ci.quantity_available + ci.quantity_damaged)
                       from public.purchase_receipt_correction_items ci
                       join public.purchase_receipt_items ri on ri.id = ci.purchase_receipt_item_id
                      where ri.purchase_order_item_id = i.id), 0)
  union all
  -- 2. Línea de recepción cuyo documento de inventario no coincide por bucket.
  select o.id, o.folio, ri.id, 'receipt_ledger_mismatch',
         (ri.quantity_available + ri.quantity_damaged)::bigint,
         coalesce((select sum(m.delta) from public.inventory_movements m where m.operation_id = ri.inventory_operation_id), 0)::bigint
    from public.purchase_receipt_items ri
    join public.purchase_receipts r on r.id = ri.purchase_receipt_id
    join public.purchase_orders o on o.id = r.purchase_order_id
   where ri.quantity_available <> coalesce((select sum(m.delta) from public.inventory_movements m
                                             where m.operation_id = ri.inventory_operation_id and m.bucket = 'available'
                                               and m.movement_type = 'purchase_receipt'), 0)
      or ri.quantity_damaged <> coalesce((select sum(m.delta) from public.inventory_movements m
                                           where m.operation_id = ri.inventory_operation_id and m.bucket = 'damaged'
                                             and m.movement_type = 'purchase_receipt'), 0)
  union all
  -- 3. Línea de corrección cuyo documento de inventario no coincide por bucket.
  select o.id, o.folio, ci.id, 'correction_ledger_mismatch',
         (-(ci.quantity_available + ci.quantity_damaged))::bigint,
         coalesce((select sum(m.delta) from public.inventory_movements m where m.operation_id = ci.inventory_operation_id), 0)::bigint
    from public.purchase_receipt_correction_items ci
    join public.purchase_receipt_corrections c on c.id = ci.correction_id
    join public.purchase_receipts r on r.id = c.purchase_receipt_id
    join public.purchase_orders o on o.id = r.purchase_order_id
   where -ci.quantity_available <> coalesce((select sum(m.delta) from public.inventory_movements m
                                              where m.operation_id = ci.inventory_operation_id and m.bucket = 'available'
                                                and m.movement_type = 'purchase_receipt_correction'), 0)
      or -ci.quantity_damaged <> coalesce((select sum(m.delta) from public.inventory_movements m
                                            where m.operation_id = ci.inventory_operation_id and m.bucket = 'damaged'
                                              and m.movement_type = 'purchase_receipt_correction'), 0)
  union all
  -- 4. Estado de la orden que no corresponde a sus cantidades netas.
  select o.id, o.folio, o.id, 'status_mismatch', null::bigint, null::bigint
    from public.purchase_orders o
    join lateral (
      select sum(i.quantity_ordered) as ordered, sum(i.quantity_received) as received
        from public.purchase_order_items i where i.purchase_order_id = o.id
    ) t on true
   where o.status in ('ordered', 'partially_received', 'received')
     and o.status <> case
       when coalesce(t.received, 0) = 0 then 'ordered'::public.purchase_order_status
       when t.received = t.ordered then 'received'::public.purchase_order_status
       else 'partially_received'::public.purchase_order_status
     end;
end;
$$;

-- -----------------------------------------------------------------------------
-- EXECUTE: solo usuarios autenticados (cada RPC valida rol/ubicación dentro)
-- -----------------------------------------------------------------------------
revoke all on function
  public.admin_purchase_order_create(uuid, uuid, text, date, text, text),
  public.admin_purchase_order_update(uuid, uuid, uuid, text, date, text, text),
  public.admin_purchase_order_add_item(uuid, uuid, integer, bigint),
  public.admin_purchase_order_update_item(uuid, integer, bigint),
  public.admin_purchase_order_remove_item(uuid),
  public.admin_purchase_order_confirm(uuid),
  public.admin_purchase_order_cancel(uuid, text),
  public.admin_purchase_order_close(uuid, text),
  public.admin_purchase_orders(public.purchase_order_status, uuid, text),
  public.admin_purchase_order_detail(uuid),
  public.receiving_orders(uuid),
  public.receiving_order_lines(uuid),
  public.purchase_receive(uuid, jsonb, uuid, text),
  public.purchase_receipt_correct(uuid, jsonb, text, uuid),
  public.receipt_history(uuid, uuid, integer),
  public.admin_purchase_reconciliation()
from public, anon;
grant execute on function
  public.admin_purchase_order_create(uuid, uuid, text, date, text, text),
  public.admin_purchase_order_update(uuid, uuid, uuid, text, date, text, text),
  public.admin_purchase_order_add_item(uuid, uuid, integer, bigint),
  public.admin_purchase_order_update_item(uuid, integer, bigint),
  public.admin_purchase_order_remove_item(uuid),
  public.admin_purchase_order_confirm(uuid),
  public.admin_purchase_order_cancel(uuid, text),
  public.admin_purchase_order_close(uuid, text),
  public.admin_purchase_orders(public.purchase_order_status, uuid, text),
  public.admin_purchase_order_detail(uuid),
  public.receiving_orders(uuid),
  public.receiving_order_lines(uuid),
  public.purchase_receive(uuid, jsonb, uuid, text),
  public.purchase_receipt_correct(uuid, jsonb, text, uuid),
  public.receipt_history(uuid, uuid, integer),
  public.admin_purchase_reconciliation()
to authenticated;
