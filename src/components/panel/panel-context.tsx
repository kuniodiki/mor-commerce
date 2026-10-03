"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { demoUserByRole } from "@/data/demo/operations";
import type { PanelSnapshot } from "@/lib/data/operations";
import { can, type Permission } from "@/lib/permissions";
import type { Location, Role, UserProfile } from "@/types/domain";

/**
 * Sesión DEMO del panel.
 *
 * Permite previsualizar cómo se vería el panel para cada rol. Es solo una
 * vista previa en memoria (sin localStorage): NO es autenticación ni
 * autorización. En Fase 2 el usuario, su rol y sus ubicaciones vendrán de
 * Supabase Auth y las restricciones se aplicarán en servidor/RLS.
 */
interface PanelContextValue {
  data: PanelSnapshot;
  role: Role;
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

export function PanelProvider({ data, children }: { data: PanelSnapshot; children: ReactNode }) {
  const [role, setRoleState] = useState<Role>("admin");
  const [activeLocationId, setActiveLocationId] = useState<string>("loc-pzr");

  const value = useMemo<PanelContextValue>(() => {
    const user = data.users.find((u) => u.id === demoUserByRole[role]) ?? null;
    const allowedLocations =
      role === "admin"
        ? data.locations
        : data.locations.filter((l) => user?.locationIds.includes(l.id));
    const activeLocation =
      allowedLocations.find((l) => l.id === activeLocationId) ?? allowedLocations[0] ?? null;

    return {
      data,
      role,
      setRole: (r) => {
        setRoleState(r);
        const u = data.users.find((x) => x.id === demoUserByRole[r]);
        if (u?.locationIds[0]) setActiveLocationId(u.locationIds[0]);
      },
      user,
      allowedLocations,
      activeLocation,
      setActiveLocationId,
      can: (p) => can(role, p),
      userName: (id) => data.users.find((u) => u.id === id)?.name ?? "—",
      locationName: (id) => data.locations.find((l) => l.id === id)?.name ?? "—",
    };
  }, [data, role, activeLocationId]);

  return <PanelContext.Provider value={value}>{children}</PanelContext.Provider>;
}

export function usePanel(): PanelContextValue {
  const ctx = useContext(PanelContext);
  if (!ctx) throw new Error("usePanel debe usarse dentro de <PanelProvider>");
  return ctx;
}
