import "server-only";
/**
 * Datos del panel desde Supabase (modo `supabase`).
 *
 * Todas las consultas usan la sesión del usuario: RLS decide qué devuelve.
 * - Costos: NUNCA se consultan aquí (viven en private.variant_costs; solo admin vía RPC).
 * - Inventario y ventas: llegan en Fases 3–4; aquí van vacíos.
 */
import type { StaffSession } from "@/lib/auth/session";
import { toProduct, toRole } from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";
import type { UserProfile } from "@/types/domain";
import type { PanelSnapshot, VariantRow } from "./operations";

export async function getLivePanelSnapshot(session: StaffSession): Promise<PanelSnapshot> {
  const supabase = await createClient();

  const isAdmin = session.dbRole === "admin";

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

  // Usuarios: el admin necesita el directorio; los demás solo su propia cuenta,
  // que ya viene en la sesión. No se consultan perfiles ni asignaciones ajenas.
  const users: UserProfile[] = isAdmin ? await listUsersForAdmin() : [selfProfile(session)];

  return {
    locations: session.locations,
    users,
    variants,
    inventory: [],
    sales: [],
    products,
  };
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

/** Directorio de usuarios (solo admin; RLS lo exige también). */
export async function listUsersForAdmin(): Promise<UserProfile[]> {
  const supabase = await createClient();
  const [profilesRes, assignmentsRes] = await Promise.all([
    supabase.from("profiles").select("id, display_name, role, active, created_at").order("display_name"),
    supabase.from("user_locations").select("user_id, location_id"),
  ]);
  if (profilesRes.error) throw new Error(`No se pudieron cargar los usuarios: ${profilesRes.error.message}`);
  const assignments = assignmentsRes.data ?? [];
  return (profilesRes.data ?? []).map((p) => ({
    id: p.id,
    name: p.display_name,
    email: null,
    role: toRole(p.role),
    status: p.active ? "activo" : "inactivo",
    locationIds: assignments.filter((a) => a.user_id === p.id).map((a) => a.location_id),
    createdAt: p.created_at,
  }));
}
