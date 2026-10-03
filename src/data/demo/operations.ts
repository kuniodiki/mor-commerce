/**
 * DATOS DE PRUEBA — usuarios, existencias y ventas ficticias para el panel.
 * No representan operaciones reales. Nada aquí se guarda ni se modifica.
 */
import type { InventoryBalance, PaymentMethod, Role, UserProfile } from "@/types/domain";
import { demoVariants } from "./catalog";

export const demoUsers: UserProfile[] = [
  { id: "usr-demo-admin", name: "Kunio", email: null, role: "admin", status: "activo", locationIds: ["loc-pzr", "loc-pue", "loc-xal"], createdAt: "2026-10-01T15:00:00Z" },
  { id: "usr-demo-op", name: "Operación Poza Rica", email: null, role: "operacion", status: "activo", locationIds: ["loc-pzr"], createdAt: "2026-10-01T15:00:00Z" },
  { id: "usr-demo-vpue", name: "Vendedor Demo Puebla", email: null, role: "vendedor", status: "invitado", locationIds: ["loc-pue"], createdAt: "2026-10-01T15:00:00Z" },
  { id: "usr-demo-vxal", name: "Vendedor Demo Xalapa", email: null, role: "vendedor", status: "invitado", locationIds: ["loc-xal"], createdAt: "2026-10-01T15:00:00Z" },
];

/** Usuario demo que representa a cada rol en la vista previa de permisos. */
export const demoUserByRole: Record<Role, string> = {
  admin: "usr-demo-admin",
  operacion: "usr-demo-op",
  vendedor: "usr-demo-vpue",
};

/** Existencias ficticias determinísticas por variante y ubicación. */
export const demoInventory: InventoryBalance[] = demoVariants.flatMap((v, i) => [
  { variantId: v.id, locationId: "loc-pzr", onHand: (i * 7) % 6, reserved: 0, inTransit: 0, damaged: i % 9 === 0 ? 1 : 0, minStock: 1 },
  { variantId: v.id, locationId: "loc-pue", onHand: (i * 5) % 4, reserved: 0, inTransit: i % 4 === 1 ? 2 : 0, damaged: 0, minStock: 1 },
  { variantId: v.id, locationId: "loc-xal", onHand: (i * 3) % 3, reserved: 0, inTransit: 0, damaged: 0, minStock: 1 },
]);

/** Costos ficticios (en la demo solo se muestran con el rol admin). */
export const demoUnitCostCents: Record<string, number> = Object.fromEntries(
  demoVariants.map((v) => [v.id, Math.round((v.priceCents ?? 0) * 0.42)]),
);

export interface DemoSaleRow {
  id: string;
  folio: string;
  sellerId: string;
  locationId: string;
  items: number;
  totalCents: number;
  method: PaymentMethod;
  status: "confirmada" | "cancelada";
  confirmedAt: string;
}

export const demoSales: DemoSaleRow[] = [
  { id: "sale-d1", folio: "DEMO-0006", sellerId: "usr-demo-op", locationId: "loc-pzr", items: 2, totalCents: 83000, method: "efectivo", status: "confirmada", confirmedAt: "2026-10-02T23:10:00Z" },
  { id: "sale-d2", folio: "DEMO-0005", sellerId: "usr-demo-op", locationId: "loc-pzr", items: 1, totalCents: 45000, method: "transferencia", status: "confirmada", confirmedAt: "2026-10-02T19:42:00Z" },
  { id: "sale-d3", folio: "DEMO-0004", sellerId: "usr-demo-vpue", locationId: "loc-pue", items: 1, totalCents: 72000, method: "terminal", status: "confirmada", confirmedAt: "2026-10-02T17:05:00Z" },
  { id: "sale-d4", folio: "DEMO-0003", sellerId: "usr-demo-admin", locationId: "loc-pzr", items: 3, totalCents: 139000, method: "efectivo", status: "confirmada", confirmedAt: "2026-10-01T22:30:00Z" },
  { id: "sale-d5", folio: "DEMO-0002", sellerId: "usr-demo-vxal", locationId: "loc-xal", items: 1, totalCents: 49000, method: "link", status: "cancelada", confirmedAt: "2026-10-01T18:15:00Z" },
  { id: "sale-d6", folio: "DEMO-0001", sellerId: "usr-demo-op", locationId: "loc-pzr", items: 1, totalCents: 38000, method: "efectivo", status: "confirmada", confirmedAt: "2026-09-30T21:00:00Z" },
];
