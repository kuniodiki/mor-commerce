import "server-only";
/**
 * Lecturas del editor de catálogo (panel, admin). Con la sesión del usuario:
 * RLS garantiza que solo un admin activo ve borradores/archivados.
 * No incluye costos.
 */
import { productImageUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database.types";

export interface AdminProductDetail {
  product: Tables<"products">;
  variants: Tables<"product_variants">[];
  images: Array<Tables<"product_images"> & { url: string }>;
  /** Requisitos de publicación (docs/MOR-PLAN.md §4); la base los vuelve a exigir. */
  readiness: { active: boolean; pricedVariant: boolean; primaryImage: boolean };
}

export async function getCatalogOptions() {
  const supabase = await createClient();
  const [categories, collections] = await Promise.all([
    supabase.from("categories").select("id, name, active").order("sort_order"),
    supabase.from("collections").select("id, name").order("name"),
  ]);
  return { categories: categories.data ?? [], collections: collections.data ?? [] };
}

export async function getAdminProduct(id: string): Promise<AdminProductDetail | null> {
  const supabase = await createClient();
  const [productRes, variantsRes, imagesRes] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).maybeSingle(),
    supabase.from("product_variants").select("*").eq("product_id", id).order("sort_order").order("sku"),
    supabase.from("product_images").select("*").eq("product_id", id).order("sort_order").order("created_at"),
  ]);
  if (!productRes.data) return null;

  const variants = variantsRes.data ?? [];
  const images = (imagesRes.data ?? []).map((i) => ({ ...i, url: productImageUrl(i.storage_path) }));

  return {
    product: productRes.data,
    variants,
    images,
    readiness: {
      active: productRes.data.status === "active",
      pricedVariant: variants.some((v) => v.active && v.price_cents !== null),
      primaryImage: images.some((i) => i.is_primary),
    },
  };
}
