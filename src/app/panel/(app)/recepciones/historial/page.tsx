import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { dataSource } from "@/config/demo";
import { requireReceiver } from "@/lib/auth/session";
import { getReceiptHistory, type ReceiptHistoryRow } from "@/lib/data/purchasing";
import { formatDateTime } from "@/lib/format";
import { PageHeader, Surface } from "@/components/panel/ui";

export const metadata: Metadata = { title: "Recepciones realizadas" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Historial de recepciones de una ubicación (sin costos para nadie en esta vista). */
export default async function Page({ searchParams }: PageProps<"/panel/recepciones/historial">) {
  if (dataSource !== "supabase") redirect("/panel/recepciones");
  const session = await requireReceiver();
  const params = await searchParams;
  const code = typeof params.ubicacion === "string" ? params.ubicacion.toUpperCase() : "PZR";
  const location = session.locations.find((l) => l.code === code && l.status === "activa");
  if (!location) redirect("/panel/recepciones");
  const orderId = typeof params.orden === "string" && UUID.test(params.orden) ? params.orden : undefined;

  const rows = await getReceiptHistory(location.id, orderId, 100);
  const receipts = new Map<string, ReceiptHistoryRow[]>();
  for (const r of rows) receipts.set(r.receipt_id, [...(receipts.get(r.receipt_id) ?? []), r]);

  return (
    <>
      <Link href={`/panel/recepciones?ubicacion=${location.code}`} className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-wine hover:underline">
        <ArrowLeft aria-hidden className="size-4" /> Recepciones
      </Link>
      <PageHeader title="Recepciones realizadas" description={`${location.name}${orderId ? " · una orden" : " · últimas 100"}`} />
      {receipts.size === 0 ? (
        <Surface>
          <p className="py-6 text-center text-sm text-ink/55">Sin recepciones registradas.</p>
        </Surface>
      ) : (
        <ul className="space-y-3">
          {[...receipts.values()].map((items) => {
            const r = items[0];
            return (
              <li key={r.receipt_id} className="rounded-md bg-surface p-4 text-sm shadow-panel">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono font-medium">
                      {r.receipt_folio} <span className="text-ink/50">· {r.order_folio}</span>
                    </p>
                    <p className="text-xs text-ink/55">
                      {formatDateTime(r.received_at)} · {r.received_by_name} · {r.location_name}
                    </p>
                    <p className="text-xs text-ink/55">
                      {r.supplier_name}
                      {r.external_reference ? ` · Ref. ${r.external_reference}` : ""}
                    </p>
                    {r.note ? <p className="text-xs text-ink/70">{r.note}</p> : null}
                  </div>
                </div>
                <ul className="mt-2 space-y-1 text-xs tabular-nums">
                  {items.map((i) => (
                    <li key={`${i.receipt_id}-${i.sku}`}>
                      <span className="font-mono">{i.sku}</span> {i.product_name}: {i.quantity_available} disponibles
                      {i.quantity_damaged ? `, ${i.quantity_damaged} dañadas` : ""}
                      {i.corrected_available || i.corrected_damaged ? (
                        <span className="text-warning">
                          {" "}
                          · corregido −{i.corrected_available} disp. / −{i.corrected_damaged} dañ.
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-xs text-ink/50">Horario de Ciudad de México. Las recepciones no se editan ni se borran.</p>
    </>
  );
}
