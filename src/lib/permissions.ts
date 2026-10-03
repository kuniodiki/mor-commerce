import type { Role } from "@/types/domain";

/**
 * Matriz de permisos INICIAL (docs/MOR-PLAN.md §5, docs/DATA-MODEL.md).
 *
 * IMPORTANTE: en Fase 1 esto solo decide qué se MUESTRA en la interfaz demo.
 * No es autorización. En Fase 2 la autorización real vive en Supabase
 * (RLS + funciones en servidor) y esta tabla debe reflejar esas reglas.
 */
export type Permission =
  | "catalog.view"
  | "catalog.manage"
  | "prices.manage"
  | "inventory.view"
  | "inventory.adjust"
  | "sales.create"
  | "sales.view_own"
  | "sales.view_location"
  | "sales.view_all"
  | "costs.view"
  | "margin.view"
  | "purchases.manage"
  | "receipts.confirm"
  | "transfers.create"
  | "transfers.receive"
  | "returns.request"
  | "returns.authorize"
  | "users.manage"
  | "locations.all";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Administrador",
  operacion: "Operación",
  vendedor: "Vendedor",
};

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  admin: [
    "catalog.view",
    "catalog.manage",
    "prices.manage",
    "inventory.view",
    "inventory.adjust",
    "sales.create",
    "sales.view_own",
    "sales.view_location",
    "sales.view_all",
    "costs.view",
    "margin.view",
    "purchases.manage",
    "receipts.confirm",
    "transfers.create",
    "transfers.receive",
    "returns.request",
    "returns.authorize",
    "users.manage",
    "locations.all",
  ],
  // Inicialmente: Poza Rica. Sin costos ni margen.
  operacion: [
    "catalog.view",
    "inventory.view",
    "sales.create",
    "sales.view_own",
    "sales.view_location",
    "receipts.confirm",
    "transfers.receive",
    "returns.request",
  ],
  vendedor: [
    "catalog.view",
    "inventory.view",
    "sales.create",
    "sales.view_own",
    "transfers.receive",
    "returns.request",
  ],
};

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
