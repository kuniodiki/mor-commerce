"use client";

import { Plus, Search } from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { formatMoney } from "@/lib/format";
import { usePanel } from "../panel-context";
import { NextPhaseButton, PageHeader, Surface, Table, td, th } from "../ui";

export function ProductsView() {
  const { data, can, mode } = usePanel();
  const isLive = mode === "live";
  const [query, setQuery] = useState("");
  // En modo real los costos nunca se envían al navegador (Fase 3: RPC admin).
  const showCost = !isLive && can("costs.view");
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
            {data.products.length} productos · {data.variants.length} variantes con SKU {isLive ? null : <DemoBadge />}
          </span>
        }
        actions={
          can("catalog.manage") ? (
            isLive ? (
              <Link href="/panel/productos/nuevo" className={buttonClasses("primary", "sm")}>
                <Plus aria-hidden className="size-4" /> Nuevo producto
              </Link>
            ) : (
              <NextPhaseButton variant="primary" icon={<Plus aria-hidden className="size-4" />}>
                Nuevo producto
              </NextPhaseButton>
            )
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

      {isLive && can("catalog.manage") ? <AdminProductList query={q} /> : null}

      <Surface flush title={isLive && can("catalog.manage") ? "Variantes y SKU" : undefined}>
        <Table minWidth={showCost ? "48rem" : "40rem"}>
          <thead>
            <tr>
              <th className={th}>Producto</th>
              <th className={th}>SKU</th>
              <th className={th}>Variante</th>
              <th className={th}>Categoría</th>
              <th className={`${th} text-right`}>{isLive ? "Precio" : "Precio demo"}</th>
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
                  {isLive ? <Badge tone="neutral">Variante</Badge> : <Badge tone="info">Demo</Badge>}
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

const STATUS_TONE = { activo: "success", borrador: "warning", archivado: "neutral" } as const;
const STATUS_LABEL = { activo: "Activo", borrador: "Borrador", archivado: "Archivado" } as const;

/** Lista de productos para administración (modo real). */
function AdminProductList({ query }: { query: string }) {
  const { data } = usePanel();
  const products = data.products.filter((p) => !query || p.name.toLowerCase().includes(query));
  return (
    <Surface flush title={`Productos (${products.length})`} className="mb-6">
      <ul className="divide-y divide-ink/5">
        {products.map((p) => (
          <li key={p.id}>
            <Link href={`/panel/productos/${p.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-ink/[0.02]">
              <span className="min-w-0">
                <span className="block truncate font-medium">{p.name}</span>
                <span className="block text-xs text-ink/55">
                  {p.categoryName} · {p.variantCount} {p.variantCount === 1 ? "variante" : "variantes"} · {formatMoney(p.priceCents)}
                </span>
              </span>
              <span className="flex shrink-0 flex-wrap justify-end gap-1">
                <Badge tone={STATUS_TONE[p.status as keyof typeof STATUS_TONE] ?? "neutral"}>
                  {STATUS_LABEL[p.status as keyof typeof STATUS_LABEL] ?? p.status}
                </Badge>
                {p.published ? <Badge tone="wine">Publicado</Badge> : null}
              </span>
            </Link>
          </li>
        ))}
        {products.length === 0 ? (
          <li className="px-4 py-10 text-center text-sm text-ink/55">Todavía no hay productos. Crea el primero como borrador.</li>
        ) : null}
      </ul>
    </Surface>
  );
}
