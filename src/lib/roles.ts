import type { Role } from "@/types/domain";

/**
 * Vocabulario de roles y permisos SEGURO PARA EL CLIENTE (solo nombres).
 * La matriz rol → permisos vive en src/lib/permissions.ts (server-only) y
 * nunca se envía completa al navegador: cada usuario recibe solo la lista de
 * su propio rol. La autorización real está en RLS.
 */
export type Permission =
  | "catalog.view"
  | "catalog.manage"
  | "prices.manage"
  | "inventory.view"
  | "inventory.open"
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

/** Permisos efectivos que recibe el cliente (solo los del rol en uso). */
export type PermissionsByRole = Partial<Record<Role, readonly Permission[]>>;
