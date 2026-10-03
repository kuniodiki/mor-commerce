/**
 * Acceso a datos OPERATIVOS del panel (inventario, ventas, usuarios).
 *
 * Fase 1: devuelve únicamente datos de prueba y solo en modo demo.
 * Fase 2+: consultas a Supabase protegidas por RLS y funciones en servidor.
 * Los costos se entregarán desde un esquema separado, solo para admin.
 */
import { isDemoMode } from "@/config/demo";
import { categories } from "@/data/categories";
import { plannedLocations } from "@/data/locations";
import { demoProducts, demoVariants } from "@/data/demo/catalog";
import {
  demoInventory,
  demoSales,
  demoUnitCostCents,
  demoUsers,
  type DemoSaleRow,
} from "@/data/demo/operations";
import type { InventoryBalance, Location, UserProfile } from "@/types/domain";

/** Fila de variante con datos de producto, pensada para POS e inventario. */
export interface VariantRow {
  variantId: string;
  productId: string;
  productName: string;
  categoryName: string;
  sku: string;
  finish: string | null;
  size: string | null;
  unit: "pieza" | "par" | "juego";
  priceCents: number | null;
  /** Solo para admin. En Fase 2 vendrá de un esquema de costos separado. */
  unitCostCents: number | null;
}

export interface PanelSnapshot {
  locations: Location[];
  users: UserProfile[];
  variants: VariantRow[];
  inventory: InventoryBalance[];
  sales: DemoSaleRow[];
  products: Array<{
    id: string;
    name: string;
    categoryName: string;
    status: string;
    published: boolean;
    variantCount: number;
    priceCents: number | null;
  }>;
}

const EMPTY: PanelSnapshot = {
  locations: plannedLocations,
  users: [],
  variants: [],
  inventory: [],
  sales: [],
  products: [],
};

/**
 * Datos del panel demo. Se carga en el servidor y se pasa a los componentes
 * cliente; ninguna operación lo modifica.
 */
export async function getPanelSnapshot(): Promise<PanelSnapshot> {
  if (!isDemoMode) return EMPTY;

  const variants: VariantRow[] = demoVariants.map((v) => {
    const p = demoProducts.find((x) => x.id === v.productId)!;
    return {
      variantId: v.id,
      productId: p.id,
      productName: p.name,
      categoryName: categories.find((c) => c.id === p.categoryId)?.name ?? "—",
      sku: v.sku,
      finish: v.finish,
      size: v.size,
      unit: p.unit,
      priceCents: v.priceCents,
      unitCostCents: demoUnitCostCents[v.id] ?? null,
    };
  });

  const products = demoProducts.map((p) => {
    const vs = demoVariants.filter((v) => v.productId === p.id);
    return {
      id: p.id,
      name: p.name,
      categoryName: categories.find((c) => c.id === p.categoryId)?.name ?? "—",
      status: p.status,
      published: p.published,
      variantCount: vs.length,
      priceCents: vs[0]?.priceCents ?? null,
    };
  });

  return {
    locations: plannedLocations,
    users: demoUsers,
    variants,
    inventory: demoInventory,
    sales: demoSales,
    products,
  };
}
