import { Check, Minus, UserPlus } from "lucide-react";
import type { ReactNode } from "react";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { ROLE_LABELS } from "@/lib/roles";
import type { Location, Role, UserProfile } from "@/types/domain";
import { NextPhaseButton, Surface, Table, td, th } from "../ui";

/** Fila de la matriz ya resuelta en servidor (sin importar la matriz aquí). */
export interface MatrixRow {
  label: string;
  roles: Record<Role, boolean>;
}

const ROLES: Role[] = ["admin", "operacion", "vendedor"];

const locationTypeLabel: Record<string, string> = {
  bodega: "Bodega",
  custodia: "Custodia",
  vendedor: "Vendedor",
  tienda: "Tienda",
};

/**
 * Configuración administrativa: usuarios, asignaciones, ubicaciones y matriz.
 * Solo se renderiza para administradores (decisión en servidor; en demo, con
 * datos ficticios). No contiene lógica de autorización: la base la aplica.
 */
export function AdminSettings({
  users,
  locations,
  matrix,
  demo,
  userManagement,
}: {
  users: UserProfile[];
  locations: Location[];
  matrix: MatrixRow[];
  demo?: boolean;
  /** Modo real: gestión de usuarios (reemplaza la lista de solo lectura). */
  userManagement?: ReactNode;
}) {
  const locationName = (id: string) => locations.find((l) => l.id === id)?.name ?? "—";

  return (
    <>
      {userManagement ? <div className="mb-6">{userManagement}</div> : null}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {userManagement ? null : (
        <Surface
          title={<span className="inline-flex items-center gap-2">Usuarios {demo ? <DemoBadge /> : null}</span>}
          action={<NextPhaseButton icon={<UserPlus aria-hidden className="size-4" />}>Invitar</NextPhaseButton>}
          flush
        >
          <ul className="divide-y divide-ink/5">
            {users.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{u.name}</p>
                  <p className="truncate text-xs text-ink/55">
                    {u.role === "admin" ? "Todas las ubicaciones" : u.locationIds.map(locationName).join(", ") || "Sin ubicaciones"}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge tone="wine">{ROLE_LABELS[u.role]}</Badge>
                  <span className="text-[0.6875rem] capitalize text-ink/55">{u.status}</span>
                </div>
              </li>
            ))}
          </ul>
          <p className="border-t border-ink/10 px-4 py-3 text-xs text-ink/55">
            Cuentas por invitación. Desactivar un usuario conserva su historial.
          </p>
        </Surface>
        )}

        <Surface title="Ubicaciones" flush>
          <ul className="divide-y divide-ink/5">
            {locations.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div>
                  <p className="font-medium">
                    {l.name} <span className="font-mono text-xs text-ink/45">{l.code}</span>
                  </p>
                  <p className="text-xs text-ink/55">
                    Tipo: {l.type ? locationTypeLabel[l.type] : "por definir (bodega, custodia, vendedor o tienda)"}
                  </p>
                </div>
                <Badge tone={l.status === "activa" ? "success" : "neutral"}>
                  {l.status === "activa" ? "Activa" : l.status === "planeada" ? "Planeada" : "Inactiva"}
                </Badge>
              </li>
            ))}
          </ul>
        </Surface>
      </div>

      <Surface title="Matriz de permisos inicial" className="mt-6" flush>
        <Table minWidth="34rem">
          <thead>
            <tr>
              <th className={th}>Permiso</th>
              {ROLES.map((r) => (
                <th key={r} className={`${th} text-center`}>
                  {ROLE_LABELS[r]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row) => (
              <tr key={row.label}>
                <td className={td}>{row.label}</td>
                {ROLES.map((r) => (
                  <td key={r} className={`${td} text-center`}>
                    {row.roles[r] ? (
                      <Check aria-label="Sí" className="mx-auto size-4 text-success" />
                    ) : (
                      <Minus aria-label="No" className="mx-auto size-4 text-ink/25" />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
        <p className="border-t border-ink/10 px-4 py-3 text-xs text-ink/55">
          Configuración inicial del plan. La autorización real se aplica en la base de datos (RLS) y en el servidor; esta
          tabla solo describe qué ve cada rol en el panel.
        </p>
      </Surface>
    </>
  );
}
