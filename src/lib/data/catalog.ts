/**
 * Acceso al catálogo PÚBLICO (web sin sesión).
 *
 * Origen según `dataSource` (src/config/demo.ts), nunca mezclado:
 *   demo     → datos de prueba (src/data/demo)
 *   supabase → proyección pública leída SIEMPRE como `anon` (createPublicClient):
 *              RLS solo devuelve productos publicados y activos, sus variantes
 *              activas e imágenes, categorías activas y colecciones publicadas.
 *   none     → vacío
 *
 * Nunca exponer aquí costos, stock por ubicación, vendedores ni borradores.
 */
import { dataSource } from "@/config/demo";
import { categories as demoCategories } from "@/data/categories"; // reales (ver nota)
import { demoCollections, demoProducts, demoVariants } from "@/data/demo/catalog";
import { productImageUrl } from "@/lib/supabase/env";
import { toCategory, toUnit } from "@/lib/supabase/mappers";
import type { Category, Cents, Collection } from "@/types/domain";

/** Proyección pública de una variante (sin costos ni stock por ubicación). */
export interface PublicVariant {
  id: string;
  sku: string;
  finish: string | null;
  size: string | null;
}

/** Imagen pública lista para <Image>. */
export interface PublicImage {
  id: string;
  url: string;
  alt: string;
  isPrimary: boolean;
}

/** Proyección pública de un producto. */
export interface PublicProduct {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: Category;
  collectionId: string | null;
  material: string | null;
  finish: string | null;
  measurements: string | null;
  careNotes: string | null;
  unit: "pieza" | "par" | "juego";
  /** Precio menor entre variantes activas. `null` = "Precio por confirmar". */
  priceCents: Cents | null;
  /** `null` = disponibilidad desconocida (inventario real llega en Fase 3). */
  available: boolean | null;
  images: PublicImage[];
  variants: PublicVariant[];
  isDemo: boolean;
}

// -----------------------------------------------------------------------------
// Fuente: demo
// -----------------------------------------------------------------------------
function demoToPublic(productId: string): PublicProduct | null {
  const p = demoProducts.find((x) => x.id === productId);
  const category = demoCategories.find((c) => c.id === p?.categoryId);
  if (!p || !category || !p.published || p.status !== "activo") return null;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description,
    category,
    collectionId: p.collectionId,
    material: p.material,
    finish: p.finish,
    measurements: p.measurements,
    careNotes: p.careNotes,
    unit: p.unit,
    priceCents: null, // La demo pública no muestra precios (solo el POS demo).
    available: null,
    images: [],
    variants: demoVariants
      .filter((v) => v.productId === p.id && v.active)
      .map(({ id, sku, finish, size }) => ({ id, sku, finish, size })),
    isDemo: true,
  };
}

// -----------------------------------------------------------------------------
// Fuente: Supabase (solo servidor; import dinámico para no cargarlo en demo)
// -----------------------------------------------------------------------------
const PRODUCT_SELECT = `
  id, slug, name, description, collection_id, material, finish, measurements, care_notes, unit,
  category:categories!inner ( id, slug, name, description, sort_order, active, created_at, updated_at ),
  variants:product_variants ( id, sku, finish, size, price_cents, active, sort_order ),
  images:product_images ( id, storage_path, alt, is_primary, sort_order )
`;

async function publicClient() {
  const { createPublicClient } = await import("@/lib/supabase/server");
  return createPublicClient();
}

type ProductQueryRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  collection_id: string | null;
  material: string | null;
  finish: string | null;
  measurements: string | null;
  care_notes: string | null;
  unit: "piece" | "pair" | "set";
  category: Parameters<typeof toCategory>[0];
  variants: { id: string; sku: string; finish: string | null; size: string | null; price_cents: number | null; active: boolean; sort_order: number }[];
  images: { id: string; storage_path: string; alt: string; is_primary: boolean; sort_order: number }[];
};

function rowToPublic(row: ProductQueryRow): PublicProduct {
  const variants = [...row.variants].filter((v) => v.active).sort((a, b) => a.sort_order - b.sort_order);
  const prices = variants.map((v) => v.price_cents).filter((c): c is number => c !== null);
  const images = [...row.images].sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    category: toCategory(row.category),
    collectionId: row.collection_id,
    material: row.material,
    finish: row.finish,
    measurements: row.measurements,
    careNotes: row.care_notes,
    unit: toUnit(row.unit),
    priceCents: prices.length ? Math.min(...prices) : null,
    available: null,
    images: images.map((i) => ({ id: i.id, url: productImageUrl(i.storage_path), alt: i.alt, isPrimary: i.is_primary })),
    variants: variants.map(({ id, sku, finish, size }) => ({ id, sku, finish, size })),
    isDemo: false,
  };
}

function logError(scope: string, error: { message: string } | null) {
  if (error) console.error(`[catálogo público] ${scope}: ${error.message}`);
}

// -----------------------------------------------------------------------------
// API pública (misma interfaz para todas las fuentes)
// -----------------------------------------------------------------------------
export async function getCategories(): Promise<Category[]> {
  // Las categorías iniciales son datos reales (src/data/categories.ts), no demo.
  if (dataSource !== "supabase") return [...demoCategories].sort((a, b) => a.sortOrder - b.sortOrder);

  const sb = await publicClient();
  const { data, error } = await sb.from("categories").select("*").eq("active", true).order("sort_order");
  logError("categorías", error);
  return (data ?? []).map(toCategory);
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const all = await getCategories();
  return all.find((c) => c.slug === slug) ?? null;
}

export async function getPublishedProducts(filter?: {
  categoryId?: string;
  collectionId?: string;
  limit?: number;
}): Promise<PublicProduct[]> {
  if (dataSource === "none") return [];

  if (dataSource === "demo") {
    const list = demoProducts
      .map((p) => demoToPublic(p.id))
      .filter((p): p is PublicProduct => p !== null)
      .filter((p) => !filter?.categoryId || p.category.id === filter.categoryId)
      .filter((p) => !filter?.collectionId || p.collectionId === filter.collectionId);
    return filter?.limit ? list.slice(0, filter.limit) : list;
  }

  const sb = await publicClient();
  // Filtros explícitos además de RLS (defensa en profundidad + índice).
  let query = sb
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("published", true)
    .eq("status", "active")
    .order("published_at", { ascending: false });
  if (filter?.categoryId) query = query.eq("category_id", filter.categoryId);
  if (filter?.collectionId) query = query.eq("collection_id", filter.collectionId);
  if (filter?.limit) query = query.limit(filter.limit);

  const { data, error } = await query.overrideTypes<ProductQueryRow[], { merge: false }>();
  logError("productos", error);
  return (data ?? []).map(rowToPublic);
}

export async function getProductBySlug(slug: string): Promise<PublicProduct | null> {
  if (dataSource === "none") return null;
  if (dataSource === "demo") {
    const p = demoProducts.find((x) => x.slug === slug);
    return p ? demoToPublic(p.id) : null;
  }

  const sb = await publicClient();
  const { data, error } = await sb
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("slug", slug)
    .eq("published", true)
    .eq("status", "active")
    .overrideTypes<ProductQueryRow[], { merge: false }>();
  logError(`producto ${slug}`, error);
  const row = data?.[0];
  return row ? rowToPublic(row) : null;
}

export async function getPublishedCollections(): Promise<Collection[]> {
  if (dataSource === "none") return [];
  if (dataSource === "demo") return demoCollections.filter((c) => c.published);

  const sb = await publicClient();
  const { data, error } = await sb.from("collections").select("*").eq("published", true).order("name");
  logError("colecciones", error);
  return (data ?? []).map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    published: c.published,
  }));
}
