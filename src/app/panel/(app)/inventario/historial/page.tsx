import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { dataSource } from "@/config/demo";
import { requireStaff } from "@/lib/auth/session";
import { getInventoryHistory, type InventoryHistoryRow } from "@/lib/data/inventory";
import { formatDateTime } from "@/lib/format";
import { PageHeader, Surface, Table, td, th } from "@/components/panel/ui";

export const metadata: Metadata = { title: "Movimientos de inventario" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const KIND: Record<InventoryHistoryRow["kind"], string> = {
  opening: "Conteo inicial",
  adjustment: "Ajuste",
  reclassification: "Reclasificación",
  purchase_receipt: "Recepción de compra",
  purchase_receipt_correction: "Corrección de recepción",
};

const REASON: Record<InventoryHistoryRow["reason"], string> = {
  opening_count: "Conteo físico",
  found: "Pieza encontrada",
  missing: "Pieza faltante",
  count_correction: "Corrección de conteo",
  damaged: "Pieza dañada",
  recovered: "Pieza recuperada",
  purchase_receipt: "Mercancía recibida",
  receipt_correction: "Error de captura",
};

function signed(n: number) {
  if (n === 0) return "0";
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}

/** Historial por documento: incluye aperturas en cero (sin líneas de movimiento). */
export default async function Page({ searchParams }: PageProps<"/panel/inventario/historial">) {
  if (dataSource !== "supabase") redirect("/panel/inventario");
  const session = await requireStaff();
  if (session.dbRole !== "admin" && session.dbRole !== "operation") redirect("/panel/inventario");

  const params = await searchParams;
  const code = typeof params.ubicacion === "string" ? params.ubicacion.toUpperCase() : "PZR";
  const location = session.locations.find((l) => l.code === code && l.status === "activa");
  if (!location) redirect("/panel/inventario");
  const variantId = typeof params.variante === "string" && UUID.test(params.variante) ? params.variante : undefined;

  const rows = await getInventoryHistory(location.id, variantId, 100);
  const subject = variantId ? rows[0] : null;

  return (
    <>
      <Link
        href={`/panel/inventario?ubicacion=${location.code}`}
        className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-wine hover:underline"
      >
        <ArrowLeft aria-hidden className="size-4" /> Inventario
      </Link>
      <PageHeader
        title="Movimientos"
        description={
          subject ? `${subject.product_name} · ${subject.sku} · ${location.name}` : `${location.name} · últimos 100 documentos`
        }
      />

      <Surface flush>
        {rows.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-ink/55">Sin movimientos registrados.</p>
        ) : (
          <>
            {/* Móvil */}
            <ul className="divide-y divide-ink/5 md:hidden">
              {rows.map((r) => (
                <li key={r.operation_id} className="px-4 py-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium">
                        {KIND[r.kind]} · {REASON[r.reason]}
                      </p>
                      {!variantId ? <p className="truncate text-xs text-ink/60">{r.product_name} · {r.sku}</p> : null}
                      <p className="text-xs text-ink/50">
                        {formatDateTime(r.created_at)} · {r.actor_name}
                      </p>
                      {r.reference ? <p className="font-mono text-[0.6875rem] text-ink/50">{r.reference}</p> : null}
                      {r.note ? <p className="mt-1 text-xs text-ink/70">{r.note}</p> : null}
                    </div>
                    <p className="text-right text-xs tabular-nums">
                      Disp. {signed(r.available_delta)}
                      <br />
                      Dañ. {signed(r.damaged_delta)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            {/* Escritorio */}
            <div className="hidden md:block">
              <Table minWidth="48rem">
                <thead>
                  <tr>
                    <th className={th}>Fecha</th>
                    {!variantId ? <th className={th}>Variante</th> : null}
                    <th className={th}>Tipo</th>
                    <th className={th}>Motivo</th>
                    <th className={`${th} text-right`}>Disponible</th>
                    <th className={`${th} text-right`}>Dañado</th>
                    <th className={th}>Registró</th>
                    <th className={th}>Nota</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.operation_id}>
                      <td className={td}>{formatDateTime(r.created_at)}</td>
                      {!variantId ? (
                        <td className={td}>
                          {r.product_name}
                          <span className="block font-mono text-[0.6875rem] text-ink/50">{r.sku}</span>
                        </td>
                      ) : null}
                      <td className={td}>
                        {KIND[r.kind]}
                        {r.reference ? <span className="block font-mono text-[0.6875rem] text-ink/50">{r.reference}</span> : null}
                      </td>
                      <td className={td}>{REASON[r.reason]}</td>
                      <td className={`${td} text-right tabular-nums`}>{signed(r.available_delta)}</td>
                      <td className={`${td} text-right tabular-nums`}>{signed(r.damaged_delta)}</td>
                      <td className={td}>{r.actor_name}</td>
                      <td className={`${td} max-w-64 truncate`}>{r.note ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </>
        )}
      </Surface>
      <p className="mt-3 text-xs text-ink/50">Horario de Ciudad de México. Los movimientos no se editan ni se borran.</p>
    </>
  );
}
