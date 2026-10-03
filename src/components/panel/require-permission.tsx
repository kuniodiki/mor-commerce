"use client";

import { Lock } from "lucide-react";
import type { ReactNode } from "react";
import type { Permission } from "@/lib/permissions";
import { usePanel } from "./panel-context";
import { EmptyState, Surface } from "./ui";

/** Oculta la sección en la vista previa de rol. NO es autorización real. */
export function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { can } = usePanel();
  if (can(permission)) return <>{children}</>;
  return (
    <Surface>
      <EmptyState icon={<Lock className="size-6" />} title="Sección no disponible para este rol">
        Con el rol seleccionado esta sección no se mostraría. En la Fase 2 el acceso se validará en el servidor.
      </EmptyState>
    </Surface>
  );
}
