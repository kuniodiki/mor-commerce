/**
 * Acceso al catálogo PÚBLICO.
 *
 * Hoy lee los datos de prueba (solo en modo demo). En Fase 2 estas mismas
 * funciones leerán de Supabase una proyección de productos publicados; los
 * componentes no deberían cambiar. Nunca exponer aquí costos, stock por
 * ubicación, vendedores ni borradores.
 */
import { isDemoMode } from "@/config/demo";
import { categories } from "@/data/categories";
import { demoCollections, demoProducts, demoVariants } from "@/data/demo/catalog";
import type { Category, Collection, Cents, ProductImage } from "@/types/domain";

/** Proyección pública de una variante (sin costos ni stock por ubicación). */
export interface PublicVariant {
  id: string;
  sku: string;
  finish: string | null;
  size: string | null;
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
  measurements: string | null;
  careNotes: string | null;
  unit: "pieza" | "par" | "juego";
  /** `null` = "Precio por confirmar". La demo pública no muestra precios. */
  priceCents: Cents | null;
  /** `null` = disponibilidad desconocida (no hay existencias registradas). */
  available: boolean | null;
  images: ProductImage[];
  variants: PublicVariant[];
  isDemo: boolean;
}

function toPublic(productId: string): PublicProduct | null {
  const p = demoProducts.find((x) => x.id === productId);
  const category = categories.find((c) => c.id === p?.categoryId);
  if (!p || !category || !p.published || p.status !== "activo") return null;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description,
    category,
    collectionId: p.collectionId,
    material: p.material,
    measurements: p.measurements,
    careNotes: p.careNotes,
    unit: p.unit,
    priceCents: null,
    available: null,
    images: [],
    variants: demoVariants
      .filter((v) => v.productId === p.id && v.active)
      .map(({ id, sku, finish, size }) => ({ id, sku, finish, size })),
    isDemo: Boolean(p.isDemo),
  };
}

export async function getCategories(): Promise<Category[]> {
  return [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  return categories.find((c) => c.slug === slug) ?? null;
}

export async function getPublishedProducts(filter?: {
  categoryId?: string;
  collectionId?: string;
  limit?: number;
}): Promise<PublicProduct[]> {
  if (!isDemoMode) return []; // Fase 2: consulta a Supabase
  const list = demoProducts
    .map((p) => toPublic(p.id))
    .filter((p): p is PublicProduct => p !== null)
    .filter((p) => !filter?.categoryId || p.category.id === filter.categoryId)
    .filter((p) => !filter?.collectionId || p.collectionId === filter.collectionId);
  return filter?.limit ? list.slice(0, filter.limit) : list;
}

export async function getProductBySlug(slug: string): Promise<PublicProduct | null> {
  if (!isDemoMode) return null;
  const p = demoProducts.find((x) => x.slug === slug);
  return p ? toPublic(p.id) : null;
}

export async function getPublishedCollections(): Promise<Collection[]> {
  if (!isDemoMode) return [];
  return demoCollections.filter((c) => c.published);
}
