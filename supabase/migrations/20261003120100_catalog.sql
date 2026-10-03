-- =============================================================================
-- MÓR Commerce · Fase 2 · Catálogo
-- -----------------------------------------------------------------------------
-- categories · collections · products · product_variants · product_images
-- + private.variant_costs (costos fuera de la Data API; solo admin vía RPC).
--
-- Dinero: bigint en CENTAVOS MXN (`*_cents`). Nunca float/numeric en la app.
-- Precio null = "Precio por confirmar" (no vendible, no publicable). Nunca $0.
--
-- Superficie pública (anon): solo productos `published` y `active`, sus
-- variantes activas, sus imágenes, categorías activas y colecciones publicadas.
-- =============================================================================

create type public.product_status as enum ('draft', 'active', 'archived');
create type public.product_unit   as enum ('piece', 'pair', 'set');

-- -----------------------------------------------------------------------------
-- categories
-- -----------------------------------------------------------------------------
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null check (char_length(name) between 1 and 80),
  description text,
  sort_order  integer not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger categories_set_updated_at before update on public.categories
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- collections
-- -----------------------------------------------------------------------------
create table public.collections (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null check (char_length(name) between 1 and 120),
  description text,
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger collections_set_updated_at before update on public.collections
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- products
-- -----------------------------------------------------------------------------
create table public.products (
  id            uuid primary key default gen_random_uuid(),
  code          text unique check (code ~ '^[A-Z0-9]{2,12}$'),   -- segmento de SKU, ej. A001
  name          text not null check (char_length(name) between 1 and 160),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description   text,
  category_id   uuid not null references public.categories (id) on delete restrict,
  collection_id uuid references public.collections (id) on delete set null,
  status        public.product_status not null default 'draft',
  published     boolean not null default false,
  published_at  timestamptz,
  -- Atributos comerciales: null = por documentar. Afirmaciones (316L, PVD,
  -- hipoalergénico, resistencia al agua) requieren respaldo documental.
  material      text,
  finish        text,
  measurements  text,
  care_notes    text,
  unit          public.product_unit not null default 'piece',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint products_published_requires_active check (not published or status = 'active')
);
create index products_category_idx   on public.products (category_id);
create index products_collection_idx on public.products (collection_id);
create index products_public_idx     on public.products (published, status);
create trigger products_set_updated_at before update on public.products
  for each row execute function private.set_updated_at();

comment on column public.products.status    is 'draft = en preparación · active = vendible internamente · archived = retirado';
comment on column public.products.published is 'Visible en la web pública. Requiere datos mínimos (ver private.enforce_publication).';

-- -----------------------------------------------------------------------------
-- product_variants
-- -----------------------------------------------------------------------------
create table public.product_variants (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  sku         text not null unique check (sku ~ '^[A-Z0-9]+(-[A-Z0-9]+)*$'),
  finish      text,                 -- acabado / tono
  size        text,                 -- talla
  price_cents bigint check (price_cents is null or price_cents > 0),
  min_stock   integer not null default 0 check (min_stock >= 0),
  active      boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index product_variants_product_idx on public.product_variants (product_id);
create trigger product_variants_set_updated_at before update on public.product_variants
  for each row execute function private.set_updated_at();
comment on column public.product_variants.sku is 'SKU único por variante vendible. Formato MOR-A001-G-T7.';
comment on column public.product_variants.price_cents is 'Centavos MXN. null = precio por confirmar.';

-- -----------------------------------------------------------------------------
-- product_images
-- -----------------------------------------------------------------------------
create table public.product_images (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references public.products (id) on delete cascade,
  variant_id   uuid references public.product_variants (id) on delete set null,
  storage_path text not null unique,   -- ruta dentro del bucket product-images
  alt          text not null default '',
  sort_order   integer not null default 0,
  is_primary   boolean not null default false,
  created_at   timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);
create unique index product_images_one_primary on public.product_images (product_id) where is_primary;

-- -----------------------------------------------------------------------------
-- Costos privados (Fase 3 calculará el costo promedio; aquí solo el resguardo)
-- -----------------------------------------------------------------------------
create table private.variant_costs (
  variant_id uuid primary key references public.product_variants (id) on delete cascade,
  cost_cents bigint not null check (cost_cents >= 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
comment on table private.variant_costs is 'Costo vigente por variante (centavos MXN). Fuera de la Data API. Solo admin vía RPC.';
revoke all on table private.variant_costs from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Reglas de publicación (docs/MOR-PLAN.md §4): publicar requiere producto activo,
-- al menos una variante activa con SKU y precio, e imagen principal.
-- -----------------------------------------------------------------------------
create or replace function private.enforce_publication()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.published then
    if new.status <> 'active' then
      raise exception 'Solo un producto activo puede publicarse' using errcode = '23514';
    end if;
    if not exists (
      select 1 from public.product_variants v
       where v.product_id = new.id and v.active and v.price_cents is not null
    ) then
      raise exception 'Publicar requiere al menos una variante activa con SKU y precio'
        using errcode = '23514';
    end if;
    if not exists (
      select 1 from public.product_images i
       where i.product_id = new.id and i.is_primary
    ) then
      raise exception 'Publicar requiere una imagen principal' using errcode = '23514';
    end if;
    if new.published_at is null then
      new.published_at := now();
    end if;
  else
    new.published_at := null;
  end if;
  return new;
end;
$$;

create trigger products_enforce_publication
  before insert or update of published, status on public.products
  for each row execute function private.enforce_publication();

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.categories       enable row level security;
alter table public.collections      enable row level security;
alter table public.products         enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images   enable row level security;

-- Lectura pública (anon y cualquier usuario autenticado) -----------------------
create policy categories_select_public on public.categories
  for select to anon, authenticated
  using (active);

create policy collections_select_public on public.collections
  for select to anon, authenticated
  using (published);

create policy products_select_public on public.products
  for select to anon, authenticated
  using (published and status = 'active');

create policy product_variants_select_public on public.product_variants
  for select to anon, authenticated
  using (
    active and exists (
      select 1 from public.products p
       where p.id = product_id and p.published and p.status = 'active'
    )
  );

create policy product_images_select_public on public.product_images
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.products p
       where p.id = product_id and p.published and p.status = 'active'
    )
  );

-- Lectura interna (personal activo) -------------------------------------------
-- admin: todo. operation/seller: productos activos (aunque no estén publicados)
-- y sus variantes activas: es lo necesario para vender.
create policy categories_select_admin on public.categories
  for select to authenticated
  using (private.is_admin());

create policy collections_select_staff on public.collections
  for select to authenticated
  using (private.is_staff());

create policy products_select_staff on public.products
  for select to authenticated
  using (private.is_admin() or (private.is_staff() and status = 'active'));

create policy product_variants_select_staff on public.product_variants
  for select to authenticated
  using (
    private.is_admin()
    or (
      private.is_staff() and active and exists (
        select 1 from public.products p
         where p.id = product_id and p.status = 'active'
      )
    )
  );

create policy product_images_select_staff on public.product_images
  for select to authenticated
  using (
    private.is_admin()
    or (
      private.is_staff() and exists (
        select 1 from public.products p
         where p.id = product_id and p.status = 'active'
      )
    )
  );

-- Escritura: solo admin --------------------------------------------------------
create policy categories_insert_admin  on public.categories  for insert to authenticated with check (private.is_admin());
create policy categories_update_admin  on public.categories  for update to authenticated using (private.is_admin()) with check (private.is_admin());

create policy collections_insert_admin on public.collections for insert to authenticated with check (private.is_admin());
create policy collections_update_admin on public.collections for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy collections_delete_admin on public.collections for delete to authenticated using (private.is_admin());

create policy products_insert_admin on public.products for insert to authenticated with check (private.is_admin());
create policy products_update_admin on public.products for update to authenticated using (private.is_admin()) with check (private.is_admin());
-- Solo se borran borradores; lo demás se archiva.
create policy products_delete_admin_draft on public.products for delete to authenticated
  using (private.is_admin() and status = 'draft');

create policy product_variants_insert_admin on public.product_variants for insert to authenticated with check (private.is_admin());
create policy product_variants_update_admin on public.product_variants for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy product_variants_delete_admin on public.product_variants for delete to authenticated using (private.is_admin());

create policy product_images_insert_admin on public.product_images for insert to authenticated with check (private.is_admin());
create policy product_images_update_admin on public.product_images for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy product_images_delete_admin on public.product_images for delete to authenticated using (private.is_admin());

-- -----------------------------------------------------------------------------
-- Grants explícitos
-- -----------------------------------------------------------------------------
revoke all on table
  public.categories, public.collections, public.products,
  public.product_variants, public.product_images
from anon, authenticated;

grant select on table
  public.categories, public.collections, public.products,
  public.product_variants, public.product_images
to anon, authenticated;

grant insert, update on table
  public.categories, public.collections, public.products,
  public.product_variants, public.product_images
to authenticated;

grant delete on table
  public.collections, public.products, public.product_variants, public.product_images
to authenticated;

-- -----------------------------------------------------------------------------
-- Costos: acceso exclusivo de admin mediante funciones
-- -----------------------------------------------------------------------------
create or replace function public.admin_list_variant_costs()
returns table (variant_id uuid, cost_cents bigint, updated_at timestamptz)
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
    select c.variant_id, c.cost_cents, c.updated_at from private.variant_costs c;
end;
$$;

create or replace function public.admin_set_variant_cost(p_variant_id uuid, p_cost_cents bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_cost_cents is null or p_cost_cents < 0 then
    raise exception 'Costo inválido' using errcode = '22023';
  end if;
  insert into private.variant_costs (variant_id, cost_cents, updated_by)
  values (p_variant_id, p_cost_cents, (select auth.uid()))
  on conflict (variant_id) do update
    set cost_cents = excluded.cost_cents,
        updated_at = now(),
        updated_by = excluded.updated_by;
end;
$$;

revoke all on function public.admin_list_variant_costs() from public, anon;
revoke all on function public.admin_set_variant_cost(uuid, bigint) from public, anon;
grant execute on function public.admin_list_variant_costs() to authenticated;
grant execute on function public.admin_set_variant_cost(uuid, bigint) to authenticated;

revoke all on function private.enforce_publication() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Un producto publicado no puede perder sus requisitos mínimos: si se quita el
-- último precio/variante activa o la imagen principal, primero hay que
-- despublicarlo.
-- -----------------------------------------------------------------------------
create or replace function private.guard_published_requirements()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_product_id uuid := coalesce(old.product_id, new.product_id);
begin
  if exists (select 1 from public.products p where p.id = v_product_id and p.published) then
    if not exists (
      select 1 from public.product_variants v
       where v.product_id = v_product_id and v.active and v.price_cents is not null
    ) then
      raise exception 'El producto está publicado: necesita al menos una variante activa con precio. Despublícalo primero.'
        using errcode = '23514';
    end if;
    if not exists (
      select 1 from public.product_images i
       where i.product_id = v_product_id and i.is_primary
    ) then
      raise exception 'El producto está publicado: necesita imagen principal. Despublícalo primero.'
        using errcode = '23514';
    end if;
  end if;
  return null;
end;
$$;

create constraint trigger product_variants_guard_published
  after update of active, price_cents or delete on public.product_variants
  deferrable initially deferred
  for each row execute function private.guard_published_requirements();

create constraint trigger product_images_guard_published
  after update of is_primary or delete on public.product_images
  deferrable initially deferred
  for each row execute function private.guard_published_requirements();

revoke all on function private.guard_published_requirements() from public, anon, authenticated;
