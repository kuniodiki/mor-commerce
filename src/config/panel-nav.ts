import type { Permission } from "@/lib/permissions";

export type PanelIcon =
  | "home"
  | "sale"
  | "receipt"
  | "tag"
  | "boxes"
  | "truck"
  | "arrows"
  | "settings";

export interface PanelNavItem {
  label: string;
  href: string;
  icon: PanelIcon;
  /** Permiso mínimo para mostrar la entrada (solo interfaz, no autorización). */
  permission: Permission;
  /** Aparece en la barra inferior móvil. */
  mobilePrimary?: boolean;
}

export const panelNav: PanelNavItem[] = [
  { label: "Inicio", href: "/panel", icon: "home", permission: "catalog.view", mobilePrimary: true },
  { label: "Nueva venta", href: "/panel/nueva-venta", icon: "sale", permission: "sales.create", mobilePrimary: true },
  { label: "Ventas", href: "/panel/ventas", icon: "receipt", permission: "sales.view_own", mobilePrimary: true },
  { label: "Productos", href: "/panel/productos", icon: "tag", permission: "catalog.view" },
  { label: "Inventario", href: "/panel/inventario", icon: "boxes", permission: "inventory.view", mobilePrimary: true },
  { label: "Compras", href: "/panel/compras", icon: "truck", permission: "purchases.manage" },
  { label: "Transferencias", href: "/panel/transferencias", icon: "arrows", permission: "transfers.receive" },
  { label: "Configuración", href: "/panel/configuracion", icon: "settings", permission: "catalog.view" },
];
