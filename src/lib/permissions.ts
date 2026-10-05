import "server-only";
import type { Role } from "@/types/domain";
import type { Permission, PermissionsByRole } from "./roles";

/**
 * Matriz de permisos INICIAL (docs/MOR-PLAN.md §5, docs/SECURITY.md).
 *
 * SERVER-ONLY: no se incluye en el JavaScript del navegador. El servidor envía
 * a cada usuario únicamente los permisos de su rol (permissionsFor), y la
 * matriz completa solo se renderiza para administradores.
 *
 * Decide qué muestra la interfaz; NO es autorización. La autorización real
 * está en Supabase (RLS + grants + RPC) y en las comprobaciones de servidor.
 */
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  admin: [
    "catalog.view",
    "catalog.manage",
    "prices.manage",
    "inventory.view",
    "inventory.open",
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
  // Ubicaciones asignadas (Poza Rica). Gestiona el catálogo (productos,
  // variantes, precios de venta, fotos, publicación) y registra el conteo
  // inicial de inventario. Sin ajustes, costos, margen, usuarios, roles ni ubicaciones.
  operacion: [
    "catalog.view",
    "catalog.manage",
    "prices.manage",
    "inventory.view",
    "inventory.open",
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

/** Etiquetas de la matriz (solo se muestran al administrador). */
export const PERMISSION_LABELS: Array<[Permission, string]> = [
  ["catalog.manage", "Administrar catálogo"],
  ["prices.manage", "Administrar precios"],
  ["locations.all", "Ver todas las ubicaciones"],
  ["sales.create", "Registrar ventas"],
  ["sales.view_all", "Ver todas las ventas"],
  ["sales.view_location", "Ver ventas de su ubicación"],
  ["sales.view_own", "Ver sus propias ventas"],
  ["costs.view", "Ver costos"],
  ["margin.view", "Ver margen"],
  ["purchases.manage", "Gestionar compras"],
  ["receipts.confirm", "Confirmar recepciones"],
  ["inventory.open", "Registrar conteo inicial"],
  ["inventory.adjust", "Ajustes de inventario"],
  ["transfers.create", "Crear transferencias"],
  ["transfers.receive", "Recibir transferencias"],
  ["returns.authorize", "Autorizar devoluciones"],
  ["users.manage", "Administrar usuarios"],
];

/** Permisos de un solo rol: lo único que recibe el navegador en modo real. */
export function permissionsFor(role: Role): PermissionsByRole {
  return { [role]: ROLE_PERMISSIONS[role] };
}

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
