"use client";

import { Search, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { usePanel } from "../panel-context";
import { RequirePermission } from "../require-permission";
import { available } from "../scope";
import { NextPhaseButton, PageHeader, PhasePending, Surface, Table, td, th } from "../ui";

function InventoryViewDemo() {
  const { data, activeLocation, can } = usePanel();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const rows = data.inventory
    .filter((b) => b.locationId === activeLocation?.id)
    .map((b) => ({ b, v: data.variants.find((x) => x.variantId === b.variantId)! }))
    .filter(({ v }) => !q || v.productName.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q));

  const totals = rows.reduce(
    (acc, { b }) => ({
      available: acc.available + available(b),
      reserved: acc.reserved + b.reserved,
      inTransit: acc.inTransit + b.inTransit,
      damaged: acc.damaged + b.damaged,
    }),
    { available: 0, reserved: 0, inTransit: 0, damaged: 0 },
  );

  return (
    <RequirePermission permission="inventory.view">
      <PageHeader
        title="Inventario"
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {activeLocation?.name ?? "—"} · existencias por variante <DemoBadge />
          </span>
        }
        actions={
          can("inventory.adjust") ? (
            <NextPhaseButton icon={<SlidersHorizontal aria-hidden className="size-4" />}>Ajuste de inventario</NextPhaseButton>
          ) : null
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        {[
          ["Disponible", totals.available],
          ["Reservado", totals.reserved],
          ["En tránsito", totals.inTransit],
          ["Dañado", totals.damaged],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md bg-surface px-3 py-2 shadow-panel">
            <p className="text-xs text-ink/55">{label}</p>
            <p className="text-xl font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      <label className="relative mb-4 block">
        <span className="sr-only">Buscar producto o SKU</span>
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink/40" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nombre o SKU"
          className="h-12 w-full rounded-sm border border-ink/15 bg-surface pl-10 pr-3 text-base"
        />
      </label>

      {/* Móvil */}
      <Surface flush className="md:hidden">
        <ul className="divide-y divide-ink/5">
          {rows.map(({ b, v }) => (
            <li key={v.variantId} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{v.productName}</p>
                <p className="font-mono text-[0.6875rem] text-ink/50">{v.sku}</p>
                {b.inTransit || b.damaged ? (
                  <p className="mt-0.5 text-[0.6875rem] text-ink/55">
                    {b.inTransit ? `${b.inTransit} en tránsito` : ""}
                    {b.inTransit && b.damaged ? " · " : ""}
                    {b.damaged ? `${b.damaged} dañado` : ""}
                  </p>
                ) : null}
              </div>
              <StockLevel value={available(b)} min={b.minStock} />
            </li>
          ))}
        </ul>
      </Surface>

      {/* Escritorio */}
      <Surface flush className="hidden md:block">
        <Table minWidth="44rem">
          <thead>
            <tr>
              <th className={th}>Producto</th>
              <th className={th}>SKU</th>
              <th className={`${th} text-right`}>Disponible</th>
              <th className={`${th} text-right`}>Reservado</th>
              <th className={`${th} text-right`}>Tránsito</th>
              <th className={`${th} text-right`}>Dañado</th>
              <th className={`${th} text-right`}>Mín.</th>
              <th className={th}>Estado</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ b, v }) => (
              <tr key={v.variantId} className="hover:bg-ink/[0.02]">
                <td className={`${td} font-medium`}>
                  {v.productName}
                  <span className="block text-xs font-normal text-ink/50">
                    {[v.finish, v.size && `Talla ${v.size}`].filter(Boolean).join(" · ")}
                  </span>
                </td>
                <td className={`${td} font-mono text-xs`}>{v.sku}</td>
                <td className={`${td} text-right font-semibold tabular-nums`}>{available(b)}</td>
                <td className={`${td} text-right tabular-nums`}>{b.reserved}</td>
                <td className={`${td} text-right tabular-nums`}>{b.inTransit}</td>
                <td className={`${td} text-right tabular-nums`}>{b.damaged}</td>
                <td className={`${td} text-right tabular-nums text-ink/55`}>{b.minStock ?? "—"}</td>
                <td className={td}>
                  <StockBadge value={available(b)} min={b.minStock} />
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Surface>
      <p className="mt-3 text-xs text-ink/50">
        Existencias ficticias. En fases siguientes cada cambio de stock tendrá un movimiento asociado; no se editan cifras
        directamente.
      </p>
    </RequirePermission>
  );
}

function StockBadge({ value, min }: { value: number; min: number | null }) {
  if (value <= 0) return <Badge tone="danger">Sin stock</Badge>;
  if (min !== null && value <= min) return <Badge tone="warning">Bajo mínimo</Badge>;
  return <Badge tone="success">OK</Badge>;
}

function StockLevel({ value, min }: { value: number; min: number | null }) {
  return (
    <div className="flex flex-col items-end gap-1">
      <span className="text-lg font-semibold tabular-nums">{value}</span>
      <StockBadge value={value} min={min} />
    </div>
  );
}

export function InventoryView() {
  const { mode } = usePanel();
  if (mode === "live") {
    return (
      <PhasePending title="Inventario" phase="Fase 3">
        Existencias por ubicación, recepciones y movimientos llegan en la Fase 3.
      </PhasePending>
    );
  }
  return <InventoryViewDemo />;
}
