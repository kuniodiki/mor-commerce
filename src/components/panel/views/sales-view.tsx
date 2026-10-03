"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { PaymentMethod } from "@/types/domain";
import { usePanel } from "../panel-context";
import { RequirePermission } from "../require-permission";
import { visibleSales } from "../scope";
import { PageHeader, PhasePending, Surface, Table, td, th } from "../ui";

export const paymentLabel: Record<PaymentMethod, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  terminal: "Terminal",
  link: "Link de pago",
};

export function SaleStatusBadge({ status }: { status: "confirmada" | "cancelada" }) {
  return status === "confirmada" ? <Badge tone="success">Confirmada</Badge> : <Badge tone="danger">Cancelada</Badge>;
}

function SalesViewDemo() {
  const { data, role, user, userName, locationName, can } = usePanel();
  const sales = visibleSales(data.sales, role, user?.id, user?.locationIds ?? []);
  const scope = can("sales.view_all")
    ? "Todas las ubicaciones"
    : can("sales.view_location")
      ? "Ventas de tus ubicaciones"
      : "Solo tus ventas";

  return (
    <RequirePermission permission="sales.view_own">
      <PageHeader
        title="Ventas"
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {scope} <DemoBadge />
          </span>
        }
        actions={
          <Link href="/panel/nueva-venta" className={buttonClasses("primary", "sm")}>
            <Plus aria-hidden className="size-4" /> Nueva venta
          </Link>
        }
      />

      {/* Móvil: lista */}
      <Surface flush className="md:hidden">
        <ul className="divide-y divide-ink/5">
          {sales.map((s) => (
            <li key={s.id} className="px-4 py-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <p className="font-medium">{s.folio}</p>
                <p className="font-semibold tabular-nums">{formatMoney(s.totalCents)}</p>
              </div>
              <div className="mt-1 flex items-center justify-between gap-3 text-xs text-ink/55">
                <span className="truncate">
                  {formatDateTime(s.confirmedAt)} · {locationName(s.locationId)} · {userName(s.sellerId)}
                </span>
                <SaleStatusBadge status={s.status} />
              </div>
            </li>
          ))}
        </ul>
      </Surface>

      {/* Tablet/escritorio: tabla */}
      <Surface flush className="hidden md:block">
        <Table>
          <thead>
            <tr>
              <th className={th}>Folio</th>
              <th className={th}>Fecha</th>
              <th className={th}>Ubicación</th>
              <th className={th}>Vendedor</th>
              <th className={th}>Pago</th>
              <th className={`${th} text-right`}>Unid.</th>
              <th className={`${th} text-right`}>Total</th>
              <th className={th}>Estado</th>
            </tr>
          </thead>
          <tbody>
            {sales.map((s) => (
              <tr key={s.id} className="hover:bg-ink/[0.02]">
                <td className={`${td} font-medium`}>{s.folio}</td>
                <td className={td}>{formatDateTime(s.confirmedAt)}</td>
                <td className={td}>{locationName(s.locationId)}</td>
                <td className={td}>{userName(s.sellerId)}</td>
                <td className={td}>{paymentLabel[s.method]}</td>
                <td className={`${td} text-right tabular-nums`}>{s.items}</td>
                <td className={`${td} text-right font-semibold tabular-nums`}>{formatMoney(s.totalCents)}</td>
                <td className={td}>
                  <SaleStatusBadge status={s.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Surface>
      <p className="mt-3 text-xs text-ink/50">
        Ventas ficticias para revisar la interfaz. Detalle, cancelación y devolución: disponibles en una siguiente fase.
      </p>
    </RequirePermission>
  );
}

export function SalesView() {
  const { mode } = usePanel();
  if (mode === "live") {
    return (
      <PhasePending title="Ventas" phase="Fase 4">
        El registro de ventas con validación en servidor e inventario llega en la Fase 4.
      </PhasePending>
    );
  }
  return <SalesViewDemo />;
}
