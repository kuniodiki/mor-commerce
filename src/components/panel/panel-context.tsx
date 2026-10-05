"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { demoUserByRole } from "@/data/demo/operations";
import type { PanelSnapshot } from "@/lib/data/operations";
import type { Permission, PermissionsByRole } from "@/lib/roles";
import type { Location, Role, UserProfile } from "@/types/domain";

/**
 * Contexto del panel.
 *
 * mode "demo": vista previa por rol en memoria (sin localStorage). NO es
 *   autenticación ni autorización.
 * mode "live": usuario real verificado en servidor (Supabase Auth). El rol y
 *   las ubicaciones vienen del servidor y no se pueden cambiar desde aquí.
 *   Ocultar opciones en la UI es solo comodidad: la seguridad está en RLS.
 */
export interface LiveIdentity {
  userId: string;
  displayName: string;
  email: string | null;
  role: Role;
}

interface PanelContextValue {
  mode: "demo" | "live";
  data: PanelSnapshot;
  role: Role;
  /** Solo en demo. En live no hace nada. */
  setRole: (role: Role) => void;
  user: UserProfile | null;
  /** Ubicaciones que el usuario puede ver/operar. */
  allowedLocations: Location[];
  activeLocation: Location | null;
  setActiveLocationId: (id: string) => void;
  can: (permission: Permission) => boolean;
  userName: (id: string) => string;
  locationName: (id: string) => string;
}

const PanelContext = createContext<PanelContextValue | null>(null);

export function PanelProvider({
  data,
  live,
  permissions,
  children,
}: {
  data: PanelSnapshot;
  /** Presente en modo live (Supabase). */
  live?: LiveIdentity;
  /**
   * Permisos calculados en servidor. Live: solo los del rol del usuario.
   * Demo: los tres roles (para la vista previa; datos ficticios).
   */
  permissions: PermissionsByRole;
  children: ReactNode;
}) {
  const [demoRole, setDemoRole] = useState<Role>("admin");
  const [activeLocationId, setActiveLocationId] = useState<string | null>(null);

  const value = useMemo<PanelContextValue>(() => {
    const role = live ? live.role : demoRole;

    const user: UserProfile | null = live
      ? (data.users.find((u) => u.id === live.userId) ?? {
          id: live.userId,
          name: live.displayName,
          email: live.email,
          role: live.role,
          status: "activo",
          locationIds: data.locations.map((l) => l.id),
          createdAt: "",
        })
      : (data.users.find((u) => u.id === demoUserByRole[demoRole]) ?? null);

    // live: data.locations ya viene filtrado por RLS para el usuario.
    const allowedLocations = live
      ? data.locations
      : role === "admin"
        ? data.locations
        : data.locations.filter((l) => user?.locationIds.includes(l.id));

    const activeLocation =
      allowedLocations.find((l) => l.id === activeLocationId) ?? allowedLocations[0] ?? null;

    return {
      mode: live ? "live" : "demo",
      data,
      role,
      setRole: (r) => {
        if (live) return;
        setDemoRole(r);
        const u = data.users.find((x) => x.id === demoUserByRole[r]);
        if (u?.locationIds[0]) setActiveLocationId(u.locationIds[0]);
      },
      user,
      allowedLocations,
      activeLocation,
      setActiveLocationId,
      can: (p) => (permissions[role] ?? []).includes(p),
      userName: (id) => data.users.find((u) => u.id === id)?.name ?? "—",
      locationName: (id) => data.locations.find((l) => l.id === id)?.name ?? "—",
    };
  }, [data, live, permissions, demoRole, activeLocationId]);

  return <PanelContext.Provider value={value}>{children}</PanelContext.Provider>;
}

export function usePanel(): PanelContextValue {
  const ctx = useContext(PanelContext);
  if (!ctx) throw new Error("usePanel debe usarse dentro de <PanelProvider>");
  return ctx;
}

/**
 * Ámbito con datos de catálogo para una página concreta (modo live): la página
 * los carga en servidor con la sesión del usuario y los pasa aquí, en lugar de
 * que el layout consulte todo el catálogo en cada navegación.
 */
export function PanelCatalogScope({
  catalog,
  children,
}: {
  catalog: Pick<PanelSnapshot, "products" | "variants">;
  children: ReactNode;
}) {
  const ctx = usePanel();
  const value = useMemo<PanelContextValue>(
    () => ({ ...ctx, data: { ...ctx.data, products: catalog.products, variants: catalog.variants } }),
    [ctx, catalog],
  );
  return <PanelContext.Provider value={value}>{children}</PanelContext.Provider>;
}
