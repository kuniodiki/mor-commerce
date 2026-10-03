"use client";

import { ArrowLeftRight, Search, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { DemoBadge } from "@/components/ui/badge";
import { formatDateTime, formatMoney } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/roles";
import { usePanel } from "../panel-context";
import { available, visibleInventory, visibleSales } from "../scope";
import { NextPhaseButton, PageHeader, Stat, Surface } from "../ui";
import { SaleStatusBadge, paymentLabel } from "./sales-view";

function DashboardViewDemo() {
  const { data, role, user, activeLocation, can, userName, locationName } = usePanel();
  const locIds = activeLocation ? [activeLocation.id] : [];
  const sales = visibleSales(data.sales, role, user?.id, user?.locationIds ?? []);
  const confirmed = sales.filter((s) => s.status === "confirmada");
  const total = confirmed.reduce((acc, s) => acc + s.totalCents, 0);
  const units = confirmed.reduce((acc, s) => acc + s.items, 0);

  const lowStock = visibleInventory(data.inventory, locIds)
    .filter((b) => b.minStock !== null && available(b) <= b.minStock)
    .slice(0, 6);

  return (
    <>
      <PageHeader
        title={`Hola, ${user?.name ?? ""}`}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            Resumen de {activeLocation?.name ?? "—"} <DemoBadge />
          </span>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Link href="/panel/nueva-venta" className={buttonClasses("primary", "lg", "w-full justify-start")}>
          <ShoppingBag aria-hidden className="size-5" /> Nueva venta
        </Link>
        <Link href="/panel/inventario" className={buttonClasses("outline", "lg", "w-full justify-start")}>
          <Search aria-hidden className="size-5" /> Buscar existencias
        </Link>
        <NextPhaseButton icon={<ArrowLeftRight aria-hidden className="size-4" />} className="w-full [&>button]:h-13 [&>button]:w-full [&>button]:justify-start">
          Recibir transferencia
        </NextPhaseButton>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Ventas confirmadas" value={formatMoney(total)} hint="Datos de prueba" />
        <Stat label="Tickets" value={confirmed.length} hint={`${units} unidades`} />
        <Stat
          label="Ticket promedio"
          value={confirmed.length ? formatMoney(Math.round(total / confirmed.length)) : "—"}
          hint="Datos de prueba"
        />
        {can("margin.view") ? (
          <Stat label="Margen bruto" value="Pendiente" hint="Requiere costos reales (Fase 3)" />
        ) : (
          <Stat label="Bajo mínimo" value={lowStock.length} hint={activeLocation?.name} />
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Surface
          title="Ventas recientes"
          flush
          action={
            <Link href="/panel/ventas" className="text-xs text-wine hover:underline">
              Ver todas
            </Link>
          }
        >
          <ul className="divide-y divide-ink/5">
            {sales.slice(0, 5).map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">
                    {s.folio} <span className="font-normal text-ink/50">· {locationName(s.locationId)}</span>
                  </p>
                  <p className="truncate text-xs text-ink/55">
                    {formatDateTime(s.confirmedAt)} · {userName(s.sellerId)} · {paymentLabel[s.method]}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold tabular-nums">{formatMoney(s.totalCents)}</p>
                  <SaleStatusBadge status={s.status} />
                </div>
              </li>
            ))}
            {sales.length === 0 ? <li className="px-4 py-8 text-center text-sm text-ink/55">Sin ventas visibles.</li> : null}
          </ul>
        </Surface>

        <Surface
          title={`Existencias bajo mínimo · ${activeLocation?.name ?? "—"}`}
          flush
          action={
            <Link href="/panel/inventario" className="text-xs text-wine hover:underline">
              Inventario
            </Link>
          }
        >
          <ul className="divide-y divide-ink/5">
            {lowStock.map((b) => {
              const v = data.variants.find((x) => x.variantId === b.variantId);
              return (
                <li key={`${b.variantId}-${b.locationId}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{v?.productName}</p>
                    <p className="font-mono text-[0.6875rem] text-ink/50">{v?.sku}</p>
                  </div>
                  <p className="whitespace-nowrap text-xs">
                    <span className="font-semibold tabular-nums text-danger">{available(b)}</span>
                    <span className="text-ink/50"> / mín. {b.minStock}</span>
                  </p>
                </li>
              );
            })}
            {lowStock.length === 0 ? <li className="px-4 py-8 text-center text-sm text-ink/55">Nada bajo mínimo.</li> : null}
          </ul>
        </Surface>
      </div>
    </>
  );
}

function DashboardViewLive() {
  const { data, user, role, allowedLocations, can } = usePanel();
  const byStatus = (status: string) => data.products.filter((p) => p.status === status).length;
  const published = data.products.filter((p) => p.published).length;

  return (
    <>
      <PageHeader title={`Hola, ${user?.name ?? ""}`} description={`${ROLE_LABELS[role]} · cuenta verificada`} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Productos activos" value={byStatus("activo")} />
        {can("catalog.manage") ? <Stat label="Borradores" value={byStatus("borrador")} /> : null}
        <Stat label="Publicados en la web" value={published} />
        <Stat label="Ubicaciones asignadas" value={allowedLocations.length} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Surface title="Tus ubicaciones" flush>
          <ul className="divide-y divide-ink/5">
            {allowedLocations.map((l) => (
              <li key={l.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <span className="font-medium">
                  {l.name} <span className="font-mono text-xs text-ink/45">{l.code}</span>
                </span>
                <span className="text-xs text-ink/55">{l.status === "activa" ? "Activa" : "Inactiva"}</span>
              </li>
            ))}
            {allowedLocations.length === 0 ? (
              <li className="px-4 py-8 text-center text-sm text-ink/55">Sin ubicaciones asignadas.</li>
            ) : null}
          </ul>
        </Surface>
        <Surface title="Próximas fases">
          <ul className="space-y-2 text-sm text-ink/70">
            <li>Fase 3 · Compras, recepciones e inventario por ubicación.</li>
            <li>Fase 4 · Punto de venta real y transferencias.</li>
            <li>Fase 5 · Resúmenes y reportes.</li>
          </ul>
        </Surface>
      </div>
    </>
  );
}

export function DashboardView() {
  const { mode } = usePanel();
  return mode === "live" ? <DashboardViewLive /> : <DashboardViewDemo />;
}
