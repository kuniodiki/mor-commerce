"use client";

import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/format";
import { usePanel } from "../panel-context";
import { NextPhaseButton, PageHeader, Surface, Table, td, th } from "../ui";

export function ProductsView() {
  const { data, can } = usePanel();
  const [query, setQuery] = useState("");
  const showCost = can("costs.view");
  const q = query.trim().toLowerCase();

  const rows = data.variants.filter(
    (v) => !q || v.productName.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q),
  );

  return (
    <>
      <PageHeader
        title="Productos"
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {data.products.length} productos · {data.variants.length} variantes con SKU <DemoBadge />
          </span>
        }
        actions={
          can("catalog.manage") ? (
            <NextPhaseButton variant="primary" icon={<Plus aria-hidden className="size-4" />}>
              Nuevo producto
            </NextPhaseButton>
          ) : null
        }
      />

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

      <Surface flush>
        <Table minWidth={showCost ? "48rem" : "40rem"}>
          <thead>
            <tr>
              <th className={th}>Producto</th>
              <th className={th}>SKU</th>
              <th className={th}>Variante</th>
              <th className={th}>Categoría</th>
              <th className={`${th} text-right`}>Precio demo</th>
              {showCost ? <th className={`${th} text-right`}>Costo demo</th> : null}
              <th className={th}>Estado</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((v) => (
              <tr key={v.variantId} className="hover:bg-ink/[0.02]">
                <td className={`${td} font-medium`}>{v.productName}</td>
                <td className={`${td} font-mono text-xs`}>{v.sku}</td>
                <td className={td}>{[v.finish, v.size && `Talla ${v.size}`].filter(Boolean).join(" · ")}</td>
                <td className={td}>{v.categoryName}</td>
                <td className={`${td} text-right tabular-nums`}>{formatMoney(v.priceCents)}</td>
                {showCost ? (
                  <td className={`${td} text-right tabular-nums text-ink/70`}>{formatMoney(v.unitCostCents)}</td>
                ) : null}
                <td className={td}>
                  <Badge tone="info">Demo</Badge>
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-ink/55">
                  Sin resultados para “{query}”.
                </td>
              </tr>
            ) : null}
          </tbody>
        </Table>
      </Surface>
      {showCost ? (
        <p className="mt-3 text-xs text-ink/50">
          La columna de costo solo se muestra al rol Administrador. En Fase 2 los costos vivirán en un esquema separado.
        </p>
      ) : null}
    </>
  );
}
