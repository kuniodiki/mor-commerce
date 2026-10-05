import "server-only";
/**
 * Datos del panel desde Supabase (modo `supabase`).
 *
 * Todas las consultas usan la sesión del usuario: RLS decide qué devuelve.
 * - Costos: NUNCA se consultan aquí (viven en private.variant_costs; solo admin vía RPC).
 * - Inventario y ventas tienen sus propias páginas/RPC; aquí van vacíos.
 */
import type { StaffSession } from "@/lib/auth/session";
import { toProduct } from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";
import type { UserProfile } from "@/types/domain";
import type { PanelSnapshot, VariantRow } from "./operations";

/**
 * Datos que el layout del panel necesita en CADA navegación: solo la
 * identidad y ubicaciones de la sesión (ya verificadas). No consulta nada:
 * el catálogo lo cargan únicamente las páginas que lo usan
 * (getLiveCatalogSnapshot), y el directorio de usuarios, Configuración.
 */
export function getLivePanelSnapshot(session: StaffSession): PanelSnapshot {
  return {
    locations: session.locations,
    users: [selfProfile(session)],
    variants: [],
    inventory: [],
    sales: [],
    products: [],
  };
}

/** Catálogo para Productos e Inicio (modo live). Con la sesión del usuario: RLS decide. Sin costos. */
export async function getLiveCatalogSnapshot(): Promise<Pick<PanelSnapshot, "products" | "variants">> {
  const supabase = await createClient();

  const [productsRes, variantsRes, categoriesRes] = await Promise.all([
    supabase.from("products").select("*").order("name"),
    supabase.from("product_variants").select("*").order("sort_order").order("sku"),
    supabase.from("categories").select("id, name"),
  ]);

  for (const res of [productsRes, variantsRes, categoriesRes]) {
    if (res.error) throw new Error(`No se pudieron cargar los datos del panel: ${res.error.message}`);
  }

  const categoryName = new Map((categoriesRes.data ?? []).map((c) => [c.id, c.name]));
  const productRows = productsRes.data ?? [];
  const productById = new Map(productRows.map((p) => [p.id, p]));

  const variants: VariantRow[] = (variantsRes.data ?? []).flatMap((v) => {
    const p = productById.get(v.product_id);
    if (!p) return [];
    return [
      {
        variantId: v.id,
        productId: p.id,
        productName: p.name,
        categoryName: categoryName.get(p.category_id) ?? "—",
        sku: v.sku,
        finish: v.finish,
        size: v.size,
        unit: toProduct(p).unit,
        priceCents: v.price_cents,
        unitCostCents: null, // Nunca se envían costos al cliente.
      },
    ];
  });

  const products = productRows.map((p) => {
    const vs = (variantsRes.data ?? []).filter((v) => v.product_id === p.id);
    const domain = toProduct(p);
    return {
      id: p.id,
      name: p.name,
      categoryName: categoryName.get(p.category_id) ?? "—",
      status: domain.status,
      published: p.published,
      variantCount: vs.length,
      priceCents: vs.find((v) => v.price_cents !== null)?.price_cents ?? null,
    };
  });

  return { products, variants };
}

function selfProfile(session: StaffSession): UserProfile {
  return {
    id: session.userId,
    name: session.displayName,
    email: session.email,
    role: session.role,
    status: session.active ? "activo" : "inactivo",
    locationIds: session.locations.map((l) => l.id),
    createdAt: "",
  };
}
