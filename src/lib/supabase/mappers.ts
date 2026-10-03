/**
 * Traducción entre filas de Supabase (database.types.ts) y tipos de dominio
 * del frontend (src/types/domain.ts).
 *
 * Estrategia (docs/ARCHITECTURE.md §Tipos):
 * - La BASE usa valores técnicos en inglés (app_role, product_status…).
 * - El DOMINIO conserva los valores que ya usa la UI.
 * - Esta es la ÚNICA frontera donde se convierten. Los componentes nunca
 *   reciben filas crudas de Supabase.
 */
import type { Enums, Tables } from "@/types/database.types";
import type { Category, Location, LocationType, Product, ProductStatus, ProductVariant, Role } from "@/types/domain";

const roleMap: Record<Enums<"app_role">, Role> = {
  admin: "admin",
  operation: "operacion",
  seller: "vendedor",
};

const roleReverseMap: Record<Role, Enums<"app_role">> = {
  admin: "admin",
  operacion: "operation",
  vendedor: "seller",
};

const statusMap: Record<Enums<"product_status">, ProductStatus> = {
  draft: "borrador",
  active: "activo",
  archived: "archivado",
};

const statusReverseMap: Record<ProductStatus, Enums<"product_status">> = {
  borrador: "draft",
  activo: "active",
  archivado: "archived",
};

const unitMap: Record<Enums<"product_unit">, Product["unit"]> = {
  piece: "pieza",
  pair: "par",
  set: "juego",
};

const locationTypeMap: Record<Enums<"location_type">, LocationType> = {
  warehouse: "bodega",
  custody: "custodia",
  seller: "vendedor",
  store: "tienda",
};

export const toRole = (r: Enums<"app_role">): Role => roleMap[r];
export const fromRole = (r: Role): Enums<"app_role"> => roleReverseMap[r];
export const toProductStatus = (s: Enums<"product_status">): ProductStatus => statusMap[s];
export const fromProductStatus = (s: ProductStatus): Enums<"product_status"> => statusReverseMap[s];
export const toUnit = (u: Enums<"product_unit">): Product["unit"] => unitMap[u];

export function toLocation(row: Tables<"locations">): Location {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    type: row.type ? locationTypeMap[row.type] : null,
    status: row.active ? "activa" : "inactiva",
    custodianUserId: null,
  };
}

export function toCategory(row: Tables<"categories">): Category {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    sortOrder: row.sort_order,
  };
}

export function toProduct(row: Tables<"products">): Product {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    categoryId: row.category_id,
    collectionId: row.collection_id,
    status: toProductStatus(row.status),
    published: row.published,
    material: row.material,
    finish: row.finish,
    measurements: row.measurements,
    careNotes: row.care_notes,
    unit: toUnit(row.unit),
  };
}

export function toVariant(row: Tables<"product_variants">): ProductVariant {
  return {
    id: row.id,
    productId: row.product_id,
    sku: row.sku,
    finish: row.finish,
    size: row.size,
    priceCents: row.price_cents,
    minStock: row.min_stock,
    active: row.active,
  };
}
