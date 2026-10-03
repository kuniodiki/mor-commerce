import type { Metadata } from "next";
import { AccountCard } from "@/components/panel/settings/account-card";
import { AdminSettings, type MatrixRow } from "@/components/panel/settings/admin-settings";
import { PageHeader } from "@/components/panel/ui";
import { SettingsViewDemo } from "@/components/panel/views/settings-view";
import { dataSource } from "@/config/demo";
import { UserManagement } from "@/components/panel/settings/user-management";
import { listManagedUsers } from "@/lib/users/admin-users";
import { guardPanelPage, requireStaff } from "@/lib/auth/session";
import { PERMISSION_LABELS, ROLE_PERMISSIONS } from "@/lib/permissions";
import { ROLE_LABELS } from "@/lib/roles";

export const metadata: Metadata = { title: "Configuración" };

/** Matriz resuelta en servidor; solo se entrega a quien la puede ver. */
function buildMatrix(): MatrixRow[] {
  return PERMISSION_LABELS.map(([perm, label]) => ({
    label,
    roles: {
      admin: ROLE_PERMISSIONS.admin.includes(perm),
      operacion: ROLE_PERMISSIONS.operacion.includes(perm),
      vendedor: ROLE_PERMISSIONS.vendedor.includes(perm),
    },
  }));
}

/**
 * Configuración.
 * - admin: usuarios, asignaciones, ubicaciones y matriz de permisos.
 * - operation / seller: SOLO "Mi cuenta". No se consulta el directorio de
 *   usuarios ni se renderiza (ni se envía al navegador) la matriz.
 * La decisión se toma en servidor con el rol verificado de la sesión; RLS
 * sigue siendo la defensa real (un no-admin solo puede leer su propio perfil).
 */
export default async function SettingsPage() {
  await guardPanelPage();

  if (dataSource === "demo") {
    // Demo: vista previa por rol con datos ficticios (la matriz es documentación del plan).
    return <SettingsViewDemo matrix={buildMatrix()} />;
  }

  const session = await requireStaff();

  if (session.dbRole !== "admin") {
    return (
      <>
        <PageHeader title="Configuración" description="Tu cuenta" />
        <AccountCard
          name={session.displayName}
          email={session.email}
          roleLabel={ROLE_LABELS[session.role]}
          active={session.active}
          locations={session.locations}
          live
        />
      </>
    );
  }

  // Solo admin: directorio con correos (RPC admin_list_users, verificada en la base).
  const users = await listManagedUsers();
  return (
    <>
      <PageHeader title="Configuración" description="Usuarios, ubicaciones y permisos." />
      <div className="mb-6">
        <AccountCard
          name={session.displayName}
          email={session.email}
          roleLabel={ROLE_LABELS[session.role]}
          active={session.active}
          locations={session.locations}
          allLocations
          live
        />
      </div>
      <AdminSettings
        users={[]}
        locations={session.locations}
        matrix={buildMatrix()}
        userManagement={
          <UserManagement
            users={users}
            locations={session.locations.map((l) => ({ id: l.id, name: l.name, code: l.code }))}
            currentUserId={session.userId}
          />
        }
      />
    </>
  );
}
