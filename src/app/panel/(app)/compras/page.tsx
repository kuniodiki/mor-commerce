import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { dataSource } from "@/config/demo";
import { guardPanelPage, requireAdmin } from "@/lib/auth/session";
import { listPurchaseOrders, listSuppliers, type PurchaseOrderStatus } from "@/lib/data/purchasing";
import { formatDate } from "@/lib/format";
import { PURCHASE_STATUS_LABELS, PURCHASE_STATUS_TONES, SUPPLIER_KIND_LABELS, formatMinor } from "@/lib/purchasing/labels";
import { inputClass } from "@/components/panel/catalog/action-form";
import { PurchasesView } from "@/components/panel/views/purchases-view";
import { PageHeader, Surface } from "@/components/panel/ui";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";

export const metadata: Metadata = { title: "Compras" };

const STATUSES = Object.keys(PURCHASE_STATUS_LABELS) as PurchaseOrderStatus[];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Compras (admin): costos y totales calculados en la base. */
export default async function Page({ searchParams }: PageProps<"/panel/compras">) {
  if (dataSource !== "supabase") {
    await guardPanelPage();
    return <PurchasesView />;
  }
  await requireAdmin();

  const params = await searchParams;
  const status = typeof params.estado === "string" && (STATUSES as string[]).includes(params.estado)
    ? (params.estado as PurchaseOrderStatus)
    : undefined;
  const supplierId = typeof params.proveedor === "string" && UUID.test(params.proveedor) ? params.proveedor : undefined;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 60) || undefined : undefined;

  const [orders, suppliers] = await Promise.all([listPurchaseOrders({ status, supplierId, search }), listSuppliers()]);

  return (
    <>
      <PageHeader
        title="Compras"
        description="Órdenes a proveedores. Una orden no mueve inventario: solo la recepción."
        actions={
          <Link href="/panel/compras/nueva" className={buttonClasses("primary", "sm")}>
            <Plus aria-hidden className="size-4" /> Nueva compra
          </Link>
        }
      />

      <form method="get" className="mb-4 grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
        <label>
          <span className="sr-only">Estado</span>
          <select name="estado" defaultValue={status ?? ""} className={inputClass}>
            <option value="">Todos los estados</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {PURCHASE_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Proveedor</span>
          <select name="proveedor" defaultValue={supplierId ?? ""} className={inputClass}>
            <option value="">Todos los proveedores</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Folio o referencia</span>
          <input name="q" defaultValue={search ?? ""} placeholder="Folio o referencia externa" className={inputClass} />
        </label>
        <button type="submit" className={buttonClasses("outline", "md")}>
          Filtrar
        </button>
      </form>

      {orders.length === 0 ? (
        <Surface>
          <p className="py-6 text-center text-sm text-ink/55">
            {status || supplierId || search ? "Sin resultados para estos filtros." : "Todavía no hay compras registradas."}
          </p>
        </Surface>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/panel/compras/${o.id}`} className="block rounded-md bg-surface p-4 shadow-panel hover:ring-1 hover:ring-wine/30">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-medium">{o.folio}</p>
                    <p className="truncate text-sm">
                      {o.supplier_name}
                      {o.supplier_kind ? <span className="text-ink/50"> · {SUPPLIER_KIND_LABELS[o.supplier_kind]}</span> : null}
                    </p>
                    <p className="text-xs text-ink/55">
                      {formatDate(`${o.order_date}T12:00:00Z`)} · {o.destination_name}
                      {o.external_reference ? ` · Ref. ${o.external_reference}` : ""}
                    </p>
                  </div>
                  <Badge tone={PURCHASE_STATUS_TONES[o.status]}>{PURCHASE_STATUS_LABELS[o.status]}</Badge>
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <dt className="text-ink/50">Artículos</dt>
                    <dd className="tabular-nums">
                      {o.line_count} · {o.units_ordered} pzas
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink/50">Recibido / pendiente</dt>
                    <dd className="tabular-nums">
                      {o.units_received} / {o.units_ordered - o.units_received}
                    </dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-ink/50">Subtotal</dt>
                    <dd className="font-medium tabular-nums">
                      {formatMinor(Number(o.subtotal_minor), o.currency)}
                      {o.lines_without_cost ? <span className="block text-warning">{o.lines_without_cost} sin costo</span> : null}
                    </dd>
                  </div>
                </dl>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-ink/50">
        Importes en la moneda original de cada compra, sin conversión. El costo puesto en México se calculará en otra fase.
      </p>
    </>
  );
}
