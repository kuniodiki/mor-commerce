import type { Metadata } from "next";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { dataSource } from "@/config/demo";
import { guardPanelPage, requireReceiver } from "@/lib/auth/session";
import { getReceivingOrders } from "@/lib/data/purchasing";
import { formatDate } from "@/lib/format";
import { PURCHASE_STATUS_LABELS, PURCHASE_STATUS_TONES, SUPPLIER_KIND_LABELS } from "@/lib/purchasing/labels";
import { PageHeader, PhasePending, Surface } from "@/components/panel/ui";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Recepciones" };

/** Mercancía pendiente por recibir (admin u operation). Sin costos: RPC sanitizada. */
export default async function Page({ searchParams }: PageProps<"/panel/recepciones">) {
  if (dataSource !== "supabase") {
    await guardPanelPage();
    return <PhasePending title="Recepciones" phase="versión conectada a Supabase" />;
  }
  const session = await requireReceiver();
  const locations = session.locations.filter((l) => l.status === "activa");
  const params = await searchParams;
  const requested = typeof params.ubicacion === "string" ? params.ubicacion.toUpperCase() : null;
  const location = locations.find((l) => l.code === requested) ?? locations.find((l) => l.code === "PZR") ?? locations[0];

  if (!location) {
    return (
      <>
        <PageHeader title="Recepciones" />
        <Surface>
          <p className="text-sm text-ink/70">No tienes ubicaciones asignadas.</p>
        </Surface>
      </>
    );
  }

  const orders = await getReceivingOrders(location.id);

  return (
    <>
      <PageHeader
        title="Recepciones"
        description={`Mercancía por recibir en ${location.name}`}
        actions={
          <Link href={`/panel/recepciones/historial?ubicacion=${location.code}`} className="text-sm text-wine hover:underline">
            Recepciones realizadas
          </Link>
        }
      />

      {locations.length > 1 ? (
        <nav aria-label="Ubicación" className="mb-4 flex flex-wrap gap-2">
          {locations.map((l) => (
            <Link
              key={l.id}
              href={`/panel/recepciones?ubicacion=${l.code}`}
              aria-current={l.id === location.id ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-sm px-3 text-sm ring-1 ring-inset",
                l.id === location.id ? "bg-ink text-ivory ring-ink" : "bg-surface text-ink/70 ring-ink/15",
              )}
            >
              {l.name}
            </Link>
          ))}
        </nav>
      ) : null}

      {orders.length === 0 ? (
        <Surface>
          <p className="py-6 text-center text-sm text-ink/55">No hay mercancía pendiente por recibir.</p>
        </Surface>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/panel/recepciones/${o.id}`} className="block rounded-md bg-surface p-4 shadow-panel hover:ring-1 hover:ring-wine/30">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-medium">{o.folio}</p>
                    <p className="truncate text-sm">
                      {o.supplier_name}
                      {o.supplier_kind ? <span className="text-ink/50"> · {SUPPLIER_KIND_LABELS[o.supplier_kind]}</span> : null}
                    </p>
                    <p className="text-xs text-ink/55">
                      Pedido {formatDate(`${o.order_date}T12:00:00Z`)}
                      {o.external_reference ? ` · Ref. ${o.external_reference}` : ""}
                    </p>
                  </div>
                  <Badge tone={PURCHASE_STATUS_TONES[o.status]}>{PURCHASE_STATUS_LABELS[o.status]}</Badge>
                </div>
                <p className="mt-3 text-sm tabular-nums">
                  <strong>{o.units_pending}</strong> pendientes · {o.units_received} de {o.units_ordered} recibidas · {o.line_count}{" "}
                  {o.line_count === 1 ? "artículo" : "artículos"}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
