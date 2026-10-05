"use client";

import { History, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import type { InventoryRow, InventoryStatus } from "@/lib/data/inventory";
import { Surface } from "../ui";
import { AdjustForm, OpeningForm, ReclassifyForm } from "./inventory-forms";

const UNIT_LABEL: Record<InventoryRow["unit"], string> = { piece: "piezas", pair: "pares", set: "juegos" };

const FILTERS: Array<[InventoryStatus | "all", string]> = [
  ["all", "Todas"],
  ["uncounted", "Sin contar"],
  ["in_stock", "Con existencias"],
  ["out", "Agotadas"],
];

type Panel = "open" | "adjust" | "reclassify" | null;

export function InventoryList({
  rows,
  location,
  canOpen,
  canAdjust,
}: {
  rows: InventoryRow[];
  location: { id: string; code: string; name: string };
  canOpen: boolean;
  canAdjust: boolean;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<InventoryStatus | "all">(rows.some((r) => r.status === "uncounted") ? "uncounted" : "all");
  const [expanded, setExpanded] = useState<{ id: string; panel: Panel }>({ id: "", panel: null });
  const q = query.trim().toLowerCase();

  const visible = rows.filter(
    (r) =>
      (filter === "all" || r.status === filter) &&
      (!q || r.productName.toLowerCase().includes(q) || r.sku.toLowerCase().includes(q)),
  );

  const toggle = (id: string, panel: Panel) =>
    setExpanded((cur) => (cur.id === id && cur.panel === panel ? { id: "", panel: null } : { id, panel }));

  return (
    <>
      <label className="relative mb-3 block">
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

      <div role="group" aria-label="Filtrar" className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={cn(
              "min-h-11 rounded-sm px-3 text-sm ring-1 ring-inset",
              filter === value ? "bg-ink text-ivory ring-ink" : "bg-surface text-ink/70 ring-ink/15",
            )}
          >
            {label} ({value === "all" ? rows.length : rows.filter((r) => r.status === value).length})
          </button>
        ))}
      </div>

      <Surface flush>
        {visible.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-ink/55">
            {rows.length === 0 ? "No hay variantes activas en el catálogo todavía." : "Sin resultados para este filtro."}
          </p>
        ) : (
          <ul className="divide-y divide-ink/5">
            {visible.map((r) => {
              const open = expanded.id === r.variantId ? expanded.panel : null;
              const details = [r.finish, r.size && `Talla ${r.size}`].filter(Boolean).join(" · ");
              return (
                <li key={r.variantId} className="px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        {r.productName}
                        {r.productStatus === "draft" ? <span className="ml-2 text-xs font-normal text-ink/50">(borrador)</span> : null}
                        {r.productStatus === "archived" ? <span className="ml-2 text-xs font-normal text-ink/50">(archivado)</span> : null}
                        {!r.variantActive ? <span className="ml-2 text-xs font-normal text-ink/50">(variante inactiva)</span> : null}
                      </p>
                      <p className="font-mono text-[0.6875rem] text-ink/50">{r.sku}</p>
                      {details ? <p className="text-xs text-ink/55">{details}</p> : null}
                    </div>
                    <StockCell row={r} />
                  </div>

                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.canOpen && canOpen ? (
                      <RowButton active={open === "open"} onClick={() => toggle(r.variantId, "open")}>
                        Registrar conteo inicial
                      </RowButton>
                    ) : null}
                    {r.balance && canAdjust ? (
                      <>
                        <RowButton active={open === "adjust"} onClick={() => toggle(r.variantId, "adjust")}>
                          Ajustar
                        </RowButton>
                        <RowButton active={open === "reclassify"} onClick={() => toggle(r.variantId, "reclassify")}>
                          Reclasificar
                        </RowButton>
                      </>
                    ) : null}
                    {r.balance ? (
                      <Link
                        href={`/panel/inventario/historial?ubicacion=${location.code}&variante=${r.variantId}`}
                        className="inline-flex min-h-11 items-center gap-1 px-2 text-xs text-wine hover:underline"
                      >
                        <History aria-hidden className="size-3.5" /> Historial
                      </Link>
                    ) : null}
                  </div>

                  {open === "open" ? (
                    <div className="mt-3">
                      <OpeningForm
                        variantId={r.variantId}
                        locationId={location.id}
                        locationName={location.name}
                        unitLabel={UNIT_LABEL[r.unit]}
                      />
                    </div>
                  ) : null}
                  {open === "adjust" ? (
                    <div className="mt-3">
                      <AdjustForm variantId={r.variantId} locationId={location.id} />
                    </div>
                  ) : null}
                  {open === "reclassify" ? (
                    <div className="mt-3">
                      <ReclassifyForm variantId={r.variantId} locationId={location.id} />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Surface>
    </>
  );
}

function RowButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-expanded={active}
      onClick={onClick}
      className={cn(
        "min-h-11 rounded-sm px-3 text-sm ring-1 ring-inset",
        active ? "bg-wine text-ivory ring-wine" : "bg-surface text-wine ring-wine/30",
      )}
    >
      {children}
    </button>
  );
}

function StockCell({ row }: { row: InventoryRow }) {
  if (!row.balance) return <Badge tone="warning">Sin contar</Badge>;
  const { available, damaged, onHand } = row.balance;
  return (
    <div className="flex flex-col items-end gap-1 text-right">
      <span className="text-lg font-semibold tabular-nums">{available}</span>
      {available === 0 ? <Badge tone="danger">Agotado</Badge> : <Badge tone="success">Disponible</Badge>}
      <span className="text-[0.6875rem] text-ink/55 tabular-nums">
        {damaged ? `${damaged} dañado · ` : ""}físico {onHand}
      </span>
    </div>
  );
}
