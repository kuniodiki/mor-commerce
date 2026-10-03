"use client";

import { Check, Minus, UserPlus } from "lucide-react";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { ROLE_LABELS, ROLE_PERMISSIONS, type Permission } from "@/lib/permissions";
import type { Role } from "@/types/domain";
import { usePanel } from "../panel-context";
import { NextPhaseButton, PageHeader, Surface, Table, td, th } from "../ui";

const PERMISSION_LABELS: Array<[Permission, string]> = [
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
  ["inventory.adjust", "Ajustes de inventario"],
  ["transfers.create", "Crear transferencias"],
  ["transfers.receive", "Recibir transferencias"],
  ["returns.authorize", "Autorizar devoluciones"],
  ["users.manage", "Administrar usuarios"],
];

const ROLES: Role[] = ["admin", "operacion", "vendedor"];

export function SettingsView() {
  const { data, can, locationName } = usePanel();
  const manage = can("users.manage");

  return (
    <>
      <PageHeader title="Configuración" description="Usuarios, ubicaciones y permisos." />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Surface
          title={
            <span className="inline-flex items-center gap-2">
              Usuarios <DemoBadge />
            </span>
          }
          action={manage ? <NextPhaseButton icon={<UserPlus aria-hidden className="size-4" />}>Invitar</NextPhaseButton> : null}
          flush
        >
          <ul className="divide-y divide-ink/5">
            {data.users.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{u.name}</p>
                  <p className="truncate text-xs text-ink/55">{u.locationIds.map(locationName).join(", ")}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge tone="wine">{ROLE_LABELS[u.role]}</Badge>
                  <span className="text-[0.6875rem] capitalize text-ink/55">{u.status}</span>
                </div>
              </li>
            ))}
          </ul>
          <p className="border-t border-ink/10 px-4 py-3 text-xs text-ink/55">
            Cada persona tendrá su propia cuenta por invitación. Desactivar un usuario conserva su historial.
          </p>
        </Surface>

        <Surface title="Ubicaciones" flush>
          <ul className="divide-y divide-ink/5">
            {data.locations.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div>
                  <p className="font-medium">
                    {l.name} <span className="font-mono text-xs text-ink/45">{l.code}</span>
                  </p>
                  <p className="text-xs text-ink/55">Tipo: {l.type ?? "por definir (bodega, custodia, vendedor o tienda)"}</p>
                </div>
                <Badge tone={l.status === "activa" ? "success" : "neutral"}>
                  {l.status === "activa" ? "Activa" : "Planeada"}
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
            {PERMISSION_LABELS.map(([perm, label]) => (
              <tr key={perm}>
                <td className={td}>{label}</td>
                {ROLES.map((r) => {
                  const ok = ROLE_PERMISSIONS[r].includes(perm);
                  return (
                    <td key={r} className={`${td} text-center`}>
                      {ok ? (
                        <Check aria-label="Sí" className="mx-auto size-4 text-success" />
                      ) : (
                        <Minus aria-label="No" className="mx-auto size-4 text-ink/25" />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </Table>
        <p className="border-t border-ink/10 px-4 py-3 text-xs text-ink/55">
          Configuración propuesta en el plan. Operación: inicialmente Poza Rica. Vendedor: solo sus ubicaciones asignadas.
          En Fase 2 estas reglas se aplicarán en la base de datos (RLS) y en el servidor; el selector “Vista de rol” de
          esta demo no es seguridad.
        </p>
      </Surface>
    </>
  );
}
