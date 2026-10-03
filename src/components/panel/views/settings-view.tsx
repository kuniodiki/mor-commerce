"use client";

import { DemoBadge } from "@/components/ui/badge";
import { ROLE_LABELS } from "@/lib/roles";
import { usePanel } from "../panel-context";
import { AccountCard } from "../settings/account-card";
import { AdminSettings, type MatrixRow } from "../settings/admin-settings";
import { PageHeader } from "../ui";

/**
 * Configuración en MODO DEMO (datos ficticios, vista previa por rol).
 * En modo real la página decide en servidor (src/app/panel/(app)/configuracion).
 */
export function SettingsViewDemo({ matrix }: { matrix: MatrixRow[] }) {
  const { data, role, user, allowedLocations } = usePanel();

  if (role !== "admin") {
    return (
      <>
        <PageHeader
          title="Configuración"
          description={
            <span className="inline-flex flex-wrap items-center gap-2">
              Tu cuenta <DemoBadge />
            </span>
          }
        />
        <AccountCard
          name={user?.name ?? "—"}
          email={null}
          roleLabel={ROLE_LABELS[role]}
          active
          locations={allowedLocations}
          live={false}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Configuración" description="Usuarios, ubicaciones y permisos." />
      <AdminSettings users={data.users} locations={data.locations} matrix={matrix} demo />
    </>
  );
}
