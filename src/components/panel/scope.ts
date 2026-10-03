import type { DemoSaleRow } from "@/data/demo/operations";
import type { InventoryBalance, Role } from "@/types/domain";

/**
 * Alcance de datos por rol para la DEMO (docs/DATA-MODEL.md §Permisos).
 * En Fase 2 este filtrado lo hará la base (RLS); aquí solo se replica para
 * que la vista previa sea coherente.
 */
export function visibleSales(
  sales: DemoSaleRow[],
  role: Role,
  userId: string | undefined,
  locationIds: string[],
): DemoSaleRow[] {
  if (role === "admin") return sales;
  if (role === "operacion") return sales.filter((s) => locationIds.includes(s.locationId));
  return sales.filter((s) => s.sellerId === userId);
}

export function visibleInventory(inventory: InventoryBalance[], locationIds: string[]): InventoryBalance[] {
  return inventory.filter((b) => locationIds.includes(b.locationId));
}

export const available = (b: InventoryBalance) => b.onHand - b.reserved;
