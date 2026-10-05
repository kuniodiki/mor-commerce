import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { dataSource } from "@/config/demo";
import { requireReceiver } from "@/lib/auth/session";
import { getReceivingLines } from "@/lib/data/purchasing";
import { PURCHASE_STATUS_LABELS } from "@/lib/purchasing/labels";
import { ReceiveForm } from "@/components/panel/purchasing/receive-form";
import { PageHeader, Surface } from "@/components/panel/ui";

export const metadata: Metadata = { title: "Recibir mercancía" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Recepción de una orden. Datos de receiving_order_lines (sin costos). */
export default async function Page({ params }: PageProps<"/panel/recepciones/[id]">) {
  if (dataSource !== "supabase") redirect("/panel/recepciones");
  const session = await requireReceiver();
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const lines = await getReceivingLines(id);
  if (!lines || lines.length === 0) notFound();
  const head = lines[0];
  const code = session.locations.find((l) => l.id === head.location_id)?.code ?? "PZR";
  const receivable = head.order_status === "ordered" || head.order_status === "partially_received";

  return (
    <>
      <Link href={`/panel/recepciones?ubicacion=${code}`} className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-wine hover:underline">
        <ArrowLeft aria-hidden className="size-4" /> Recepciones
      </Link>
      <PageHeader
        title={`Recibir ${head.order_folio}`}
        description={`${head.supplier_name}${head.external_reference ? ` · Ref. ${head.external_reference}` : ""} · llega a ${head.location_name}`}
      />
      {receivable ? (
        <ReceiveForm lines={lines} locationCode={code} />
      ) : (
        <Surface>
          <p className="text-sm text-ink/70">
            Esta orden está {PURCHASE_STATUS_LABELS[head.order_status].toLowerCase()} y ya no admite recepciones.
          </p>
        </Surface>
      )}
      <p className="mt-4 text-xs">
        <Link href={`/panel/recepciones/historial?ubicacion=${code}&orden=${id}`} className="text-wine hover:underline">
          Ver recepciones de esta orden
        </Link>
      </p>
    </>
  );
}
