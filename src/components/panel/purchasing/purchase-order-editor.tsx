"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { ActionForm, ActionMessage, Field, SubmitButton, inputClass } from "@/components/panel/catalog/action-form";
import { Badge } from "@/components/ui/badge";
import type { ActionResult } from "@/lib/catalog/admin-actions";
import type { PurchaseOrderDetail } from "@/lib/data/purchasing";
import { formatDateTime } from "@/lib/format";
import {
  PURCHASE_CURRENCIES,
  PURCHASE_STATUS_LABELS,
  PURCHASE_STATUS_TONES,
  SUPPLIER_KIND_LABELS,
  formatMinor,
  minorToInput,
} from "@/lib/purchasing/labels";
import {
  addPurchaseItem,
  cancelPurchaseOrder,
  closePurchaseOrder,
  confirmPurchaseOrder,
  correctReceipt,
  removePurchaseItem,
  updatePurchaseItem,
  updatePurchaseOrder,
} from "@/lib/purchasing/actions";
import { Surface } from "../ui";

type ServerAction = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

export function PurchaseHeaderForm({
  action,
  suppliers,
  locations,
  defaults,
  submitLabel,
  orderId,
}: {
  action: ServerAction;
  suppliers: Array<{ id: string; name: string }>;
  locations: Array<{ id: string; code: string; name: string }>;
  defaults: {
    supplier_id?: string;
    destination_id?: string;
    currency?: string;
    order_date?: string;
    external_reference?: string | null;
    notes?: string | null;
  };
  submitLabel: string;
  orderId?: string;
}) {
  return (
    <ActionForm action={action} hidden={orderId ? { order_id: orderId } : undefined} className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Proveedor (tienda)">
          <select name="supplier_id" required defaultValue={defaults.supplier_id ?? ""} className={inputClass}>
            <option value="" disabled>
              Elegir…
            </option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Llega a">
          <select name="destination_id" required defaultValue={defaults.destination_id ?? ""} className={inputClass}>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Moneda">
          <select name="currency" defaultValue={defaults.currency ?? "MXN"} className={inputClass}>
            {PURCHASE_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Fecha de pedido">
          <input name="order_date" type="date" required defaultValue={defaults.order_date} className={inputClass} />
        </Field>
        <Field label="Referencia externa (opcional)" hint="Número de pedido del proveedor. No puede repetirse para la misma tienda.">
          <input name="external_reference" maxLength={120} defaultValue={defaults.external_reference ?? ""} className={inputClass} />
        </Field>
        <Field label="Notas internas (opcional)">
          <input name="notes" maxLength={2000} defaultValue={defaults.notes ?? ""} className={inputClass} />
        </Field>
      </div>
      <SubmitButton>{submitLabel}</SubmitButton>
    </ActionForm>
  );
}

const reasonInput = `${inputClass}`;

export function PurchaseOrderEditor({
  order,
  variants,
  suppliers,
  locations,
}: {
  order: PurchaseOrderDetail;
  variants: Array<{ id: string; label: string }>;
  suppliers: Array<{ id: string; name: string }>;
  locations: Array<{ id: string; code: string; name: string }>;
}) {
  const isDraft = order.status === "draft";
  const hasReceipts = order.receipts.length > 0;
  const ids = { order_id: order.id };
  const missingCost = order.items.filter((i) => i.unit_cost_minor === null).length;
  const usedVariants = new Set(order.items.map((i) => i.variant_id));
  const units = order.items.reduce((n, i) => n + i.quantity_ordered, 0);
  const received = order.items.reduce((n, i) => n + i.quantity_received, 0);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="min-w-0 space-y-4">
        {isDraft ? (
          <Surface title="Encabezado (borrador)">
            <PurchaseHeaderForm
              action={updatePurchaseOrder}
              orderId={order.id}
              suppliers={suppliers}
              locations={locations}
              defaults={{
                supplier_id: order.supplier.id,
                destination_id: order.destination.id,
                currency: order.currency,
                order_date: order.order_date,
                external_reference: order.external_reference,
                notes: order.notes,
              }}
              submitLabel="Guardar encabezado"
            />
          </Surface>
        ) : null}

        <Surface title={`Artículos (${order.items.length})`} flush>
          {order.items.length === 0 ? (
            <p className="px-4 py-6 text-sm text-ink/55">Agrega al menos un SKU.</p>
          ) : (
            <ul className="divide-y divide-ink/5">
              {order.items.map((i) => (
                <li key={i.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{i.product_name}</p>
                      <p className="font-mono text-[0.6875rem] text-ink/50">{i.sku}</p>
                      {[i.finish, i.size].filter(Boolean).length ? (
                        <p className="text-xs text-ink/55">{[i.finish, i.size && `Talla ${i.size}`].filter(Boolean).join(" · ")}</p>
                      ) : null}
                    </div>
                    <div className="text-right text-xs tabular-nums">
                      <p>
                        Pedido {i.quantity_ordered} · Recibido {i.quantity_received} · Pendiente {i.pending}
                      </p>
                      <p className="text-ink/60">
                        {formatMinor(i.unit_cost_minor, order.currency)} c/u
                        {i.subtotal_minor !== null ? ` · ${formatMinor(i.subtotal_minor, order.currency)}` : ""}
                      </p>
                    </div>
                  </div>
                  {isDraft ? (
                    <div className="mt-2 flex flex-wrap items-end gap-2">
                      <ActionForm action={updatePurchaseItem} hidden={{ item_id: i.id }} inlineMessage className="flex flex-wrap items-end gap-2">
                        <Field label="Cantidad">
                          <input name="quantity" inputMode="numeric" defaultValue={i.quantity_ordered} className={`${inputClass} w-24`} />
                        </Field>
                        <Field label={`Costo unitario (${order.currency})`}>
                          <input name="unit_cost" inputMode="decimal" defaultValue={minorToInput(i.unit_cost_minor)} placeholder="Sin capturar" className={`${inputClass} w-32`} />
                        </Field>
                        <SubmitButton size="sm" variant="outline">
                          Guardar
                        </SubmitButton>
                      </ActionForm>
                      <ActionForm action={removePurchaseItem} hidden={{ item_id: i.id }} inlineMessage>
                        <SubmitButton size="sm" variant="ghost" className="text-danger">
                          <Trash2 aria-hidden className="size-3.5" /> Quitar
                        </SubmitButton>
                      </ActionForm>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {isDraft ? (
            <ActionForm action={addPurchaseItem} hidden={ids} className="space-y-2 border-t border-ink/10 bg-ivory-soft p-4">
              <p className="text-sm font-medium">Agregar SKU</p>
              <div className="grid gap-2 sm:grid-cols-[1fr_6rem_9rem_auto] sm:items-end">
                <Field label="Variante (SKU)">
                  <select name="variant_id" required defaultValue="" className={inputClass}>
                    <option value="" disabled>
                      Elegir…
                    </option>
                    {variants
                      .filter((v) => !usedVariants.has(v.id))
                      .map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                  </select>
                </Field>
                <Field label="Cantidad">
                  <input name="quantity" inputMode="numeric" required className={inputClass} />
                </Field>
                <Field label={`Costo c/u (${order.currency})`}>
                  <input name="unit_cost" inputMode="decimal" placeholder="Opcional en borrador" className={inputClass} />
                </Field>
                <SubmitButton>Agregar</SubmitButton>
              </div>
              <p className="text-[0.6875rem] text-ink/50">
                Costo 0 = muestra o regalo. Vacío = sin capturar (se exige antes de confirmar). Un SKU por orden.
              </p>
            </ActionForm>
          ) : null}
        </Surface>

        {hasReceipts ? (
          <Surface title={`Recepciones (${order.receipts.length})`} flush>
            <ul className="divide-y divide-ink/5">
              {order.receipts.map((r) => (
                <ReceiptCard key={r.id} receipt={r} />
              ))}
            </ul>
          </Surface>
        ) : null}
      </div>

      <aside className="space-y-4">
        <Surface>
          <div className="flex items-start justify-between gap-2">
            <p className="font-mono text-lg">{order.folio}</p>
            <Badge tone={PURCHASE_STATUS_TONES[order.status]}>{PURCHASE_STATUS_LABELS[order.status]}</Badge>
          </div>
          <dl className="mt-3 space-y-1.5 text-sm">
            <Row label="Proveedor">
              {order.supplier.name}
              {order.supplier.kind ? ` · ${SUPPLIER_KIND_LABELS[order.supplier.kind]}` : ""}
            </Row>
            <Row label="Llega a">{order.destination.name}</Row>
            <Row label="Referencia">{order.external_reference ?? "—"}</Row>
            <Row label="Moneda">{order.currency}</Row>
            <Row label="Unidades">
              {units} pedidas · {received} recibidas
            </Row>
            <Row label="Subtotal">
              <span className="font-semibold">{formatMinor(order.subtotal_minor, order.currency)}</span>
            </Row>
          </dl>
          {missingCost ? <p className="mt-2 text-xs text-warning">{missingCost} línea(s) sin costo capturado.</p> : null}
          <p className="mt-3 text-[0.6875rem] text-ink/50">
            Creada {formatDateTime(order.created_at)} por {order.created_by_name}
            {order.ordered_at ? ` · Pedido ${formatDateTime(order.ordered_at)} por ${order.ordered_by_name}` : ""}
          </p>
          {order.close_reason ? <p className="mt-2 text-xs">Cierre: {order.close_reason}</p> : null}
          {order.cancel_reason ? <p className="mt-2 text-xs">Cancelación: {order.cancel_reason}</p> : null}
          {order.notes ? <p className="mt-2 text-xs text-ink/60">Notas: {order.notes}</p> : null}
        </Surface>

        {isDraft ? (
          <Surface title="Confirmar pedido">
            <p className="mb-3 text-xs text-ink/60">
              Después de confirmar no se cambian SKU, cantidades, costos ni moneda. La orden aparecerá en Recepciones.
            </p>
            <ActionForm action={confirmPurchaseOrder} hidden={ids}>
              <SubmitButton disabled={order.items.length === 0 || missingCost > 0}>Confirmar pedido</SubmitButton>
            </ActionForm>
          </Surface>
        ) : null}

        {order.status === "ordered" || order.status === "partially_received" ? (
          <Surface title="Recepción">
            <Link href={`/panel/recepciones/${order.id}`} className="text-sm text-wine hover:underline">
              Registrar mercancía recibida
            </Link>
          </Surface>
        ) : null}

        {(isDraft || order.status === "ordered") && !hasReceipts ? (
          <ReasonForm action={cancelPurchaseOrder} orderId={order.id} title="Cancelar orden" button="Cancelar orden" danger />
        ) : null}
        {order.status === "partially_received" ? (
          <ReasonForm
            action={closePurchaseOrder}
            orderId={order.id}
            title="Cerrar con remanente"
            button="Cerrar orden"
            hint="El pendiente ya no se recibirá. La orden queda cerrada."
          />
        ) : null}
      </aside>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink/55">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

function ReasonForm({
  action,
  orderId,
  title,
  button,
  hint,
  danger,
}: {
  action: ServerAction;
  orderId: string;
  title: string;
  button: string;
  hint?: string;
  danger?: boolean;
}) {
  return (
    <Surface title={title}>
      <ActionForm action={action} hidden={{ order_id: orderId }} className="space-y-2">
        <Field label="Motivo (obligatorio)" hint={hint}>
          <input name="reason" required minLength={3} maxLength={500} className={reasonInput} />
        </Field>
        <SubmitButton variant={danger ? "ghost" : "outline"} className={danger ? "text-danger" : undefined}>
          {button}
        </SubmitButton>
      </ActionForm>
    </Surface>
  );
}

function ReceiptCard({ receipt }: { receipt: PurchaseOrderDetail["receipts"][number] }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="px-4 py-3 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-mono font-medium">{receipt.folio}</p>
          <p className="text-xs text-ink/55">
            {formatDateTime(receipt.received_at)} · {receipt.received_by_name}
          </p>
          {receipt.note ? <p className="text-xs text-ink/60">{receipt.note}</p> : null}
        </div>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="min-h-11 rounded-sm px-3 text-sm text-wine ring-1 ring-inset ring-wine/30"
        >
          Corregir captura
        </button>
      </div>
      <ul className="mt-2 space-y-1 text-xs tabular-nums">
        {receipt.items.map((it) => (
          <li key={it.id}>
            <span className="font-mono">{it.sku}</span> · disponible {it.quantity_available}, dañado {it.quantity_damaged}
            {it.corrected_available || it.corrected_damaged ? (
              <span className="text-warning">
                {" "}
                (corregido −{it.corrected_available} / −{it.corrected_damaged})
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {receipt.corrections.map((c) => (
        <p key={c.id} className="mt-1 text-xs text-ink/60">
          {c.folio} · {formatDateTime(c.created_at)} · {c.created_by_name}: {c.reason}
        </p>
      ))}
      {open ? <CorrectionForm receipt={receipt} /> : null}
    </li>
  );
}

const initial: ActionResult = { ok: false, message: null };

function CorrectionForm({ receipt }: { receipt: PurchaseOrderDetail["receipts"][number] }) {
  const [state, action] = useActionState(correctReceipt, initial);
  // Clave de idempotencia: se conserva en reintentos y cambia tras un éxito.
  const [slot, setSlot] = useState(() => ({ at: state.at, key: crypto.randomUUID() }));
  if (state.ok && state.at !== slot.at) setSlot({ at: state.at, key: crypto.randomUUID() });

  return (
    <form action={action} className="mt-3 space-y-3 rounded-sm bg-ivory-soft p-3">
      <input type="hidden" name="receipt_id" value={receipt.id} />
      <input type="hidden" name="idempotency_key" value={slot.key} />
      <p className="text-xs text-ink/60">
        Solo para errores de captura (no es devolución al proveedor). Resta del inventario y de lo recibido; la recepción
        original se conserva.
      </p>
      {receipt.items.map((it) => {
        const netA = it.quantity_available - it.corrected_available;
        const netD = it.quantity_damaged - it.corrected_damaged;
        return (
          <div key={it.id} className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_8rem_8rem] sm:items-end">
            <p className="col-span-2 font-mono text-xs sm:col-span-1">{it.sku}</p>
            <Field label={`Quitar disponible (máx. ${netA})`}>
              <input name={`corr_available_${it.id}`} inputMode="numeric" disabled={netA === 0} className={inputClass} />
            </Field>
            <Field label={`Quitar dañado (máx. ${netD})`}>
              <input name={`corr_damaged_${it.id}`} inputMode="numeric" disabled={netD === 0} className={inputClass} />
            </Field>
          </div>
        );
      })}
      <Field label="Motivo (obligatorio)">
        <input name="reason" required minLength={3} maxLength={500} className={inputClass} />
      </Field>
      <SubmitButton variant="outline">Registrar corrección</SubmitButton>
      <ActionMessage state={state} />
    </form>
  );
}
