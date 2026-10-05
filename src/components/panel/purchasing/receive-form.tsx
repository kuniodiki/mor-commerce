"use client";

import { AlertTriangle, CheckCircle2, ImageOff } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { ActionMessage, Field, SubmitButton, inputClass } from "@/components/panel/catalog/action-form";
import { buttonClasses } from "@/components/ui/button";
import type { ReceivingLine } from "@/lib/data/purchasing";
import { PURCHASE_STATUS_LABELS } from "@/lib/purchasing/labels";
import { receivePurchase, type ReceiveResult } from "@/lib/purchasing/actions";

const initial: ReceiveResult = { ok: false, message: null };
const UNIT: Record<ReceivingLine["unit"], string> = { piece: "pzas", pair: "pares", set: "juegos" };

/**
 * Recepción física (admin u operation). Sin costos: los datos vienen de la RPC
 * sanitizada receiving_order_lines. Disponible y dañado se declaran solo aquí,
 * en el acto de recepción.
 */
export function ReceiveForm({ lines, locationCode }: { lines: ReceivingLine[]; locationCode: string }) {
  const [state, action] = useActionState(receivePurchase, initial);
  const [slot, setSlot] = useState(() => ({ at: state.at, key: crypto.randomUUID() }));
  if (state.ok && state.at !== slot.at) setSlot({ at: state.at, key: crypto.randomUUID() });

  const [available, setAvailable] = useState<Record<string, string>>({});
  const [damaged, setDamaged] = useState<Record<string, string>>({});
  const [showDamaged, setShowDamaged] = useState<Record<string, boolean>>({});
  const [stage, setStage] = useState<"edit" | "confirm">("edit");
  const [error, setError] = useState<string | null>(null);

  const order = lines[0];
  const num = (v: string | undefined) => (v && /^\d+$/.test(v.trim()) ? Number(v) : 0);
  const totalAvailable = lines.reduce((n, l) => n + num(available[l.item_id]), 0);
  const totalDamaged = lines.reduce((n, l) => n + num(damaged[l.item_id]), 0);
  const total = totalAvailable + totalDamaged;

  function review() {
    for (const l of lines) {
      for (const [label, v] of [["Disponible", available[l.item_id]], ["Dañado", damaged[l.item_id]]] as const) {
        if (v && !/^\d+$/.test(v.trim())) return setError(`${l.sku}: ${label} debe ser un número entero.`);
      }
      const n = num(available[l.item_id]) + num(damaged[l.item_id]);
      if (n > l.quantity_pending) return setError(`${l.sku}: solo quedan ${l.quantity_pending} pendientes.`);
      if (n > 0 && !l.counted) return setError(`${l.sku}: antes de recibir, registra su inventario inicial.`);
    }
    if (total === 0) return setError("Indica al menos una pieza recibida.");
    setError(null);
    setStage("confirm");
  }

  if (state.ok && state.receipt) {
    const r = state.receipt;
    return (
      <div className="space-y-3 rounded-md bg-surface p-4 shadow-panel">
        <p className="flex items-center gap-2 font-medium text-success">
          <CheckCircle2 aria-hidden className="size-5" /> {state.message}
        </p>
        <p className="text-sm">
          Ingresaron a {r.location_name}: {r.total_available} disponibles
          {r.total_damaged ? ` y ${r.total_damaged} dañadas` : ""}. Estado de la orden:{" "}
          <strong>{PURCHASE_STATUS_LABELS[r.status]}</strong>.
        </p>
        <ul className="space-y-1 text-xs tabular-nums">
          {r.lines.map((l) => (
            <li key={l.sku}>
              <span className="font-mono">{l.sku}</span>: +{l.available}
              {l.damaged ? ` (+${l.damaged} dañadas)` : ""} · recibido {l.quantity_received} · pendiente {l.quantity_pending}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Link href="/panel/recepciones" className={buttonClasses("primary", "md")}>
            Volver a recepciones
          </Link>
          {r.status === "partially_received" ? (
            <button type="button" onClick={() => window.location.reload()} className={buttonClasses("ghost", "md")}>
              Recibir más de esta orden
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="order_id" value={order.order_id} />
      <input type="hidden" name="idempotency_key" value={slot.key} />

      <ul className="space-y-3">
        {lines.map((l) => {
          const blocked = !l.counted;
          const done = l.quantity_pending === 0;
          const n = num(available[l.item_id]) + num(damaged[l.item_id]);
          return (
            <li key={l.item_id} className="rounded-md bg-surface p-3 shadow-panel">
              <div className="flex gap-3">
                <div className="size-20 shrink-0 overflow-hidden rounded-sm bg-ivory-soft">
                  {l.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={l.imageUrl} alt={l.product_name} className="size-full object-cover" />
                  ) : (
                    <div className="flex size-full items-center justify-center text-ink/30">
                      <ImageOff aria-hidden className="size-6" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{l.product_name}</p>
                  <p className="font-mono text-[0.6875rem] text-ink/50">{l.sku}</p>
                  {[l.finish, l.size].filter(Boolean).length ? (
                    <p className="text-xs text-ink/55">{[l.finish, l.size && `Talla ${l.size}`].filter(Boolean).join(" · ")}</p>
                  ) : null}
                  <p className="mt-1 text-xs tabular-nums">
                    Pedido {l.quantity_ordered} · Ya recibido {l.quantity_received} ·{" "}
                    <strong>Pendiente {l.quantity_pending}</strong> {UNIT[l.unit]}
                  </p>
                </div>
              </div>

              {done ? (
                <p className="mt-2 text-xs text-success">Línea completa.</p>
              ) : blocked ? (
                <p role="alert" className="mt-2 flex items-start gap-1.5 rounded-sm bg-warning/10 px-3 py-2 text-xs text-warning">
                  <AlertTriangle aria-hidden className="mt-px size-3.5 shrink-0" />
                  <span>
                    Antes de recibir esta mercancía, registra el inventario inicial de esta variante en {l.location_name}.{" "}
                    <Link href={`/panel/inventario?ubicacion=${locationCode}`} className="underline">
                      Ir a inventario
                    </Link>
                  </span>
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <Field label="Disponible recibido">
                    <input
                      name={`rcv_available_${l.item_id}`}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={available[l.item_id] ?? ""}
                      onChange={(e) => setAvailable({ ...available, [l.item_id]: e.target.value })}
                      readOnly={stage === "confirm"}
                      placeholder="0"
                      className={`${inputClass} tabular-nums`}
                    />
                  </Field>
                  {showDamaged[l.item_id] ? (
                    <Field label="Dañado recibido">
                      <input
                        name={`rcv_damaged_${l.item_id}`}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={damaged[l.item_id] ?? ""}
                        onChange={(e) => setDamaged({ ...damaged, [l.item_id]: e.target.value })}
                        readOnly={stage === "confirm"}
                        placeholder="0"
                        className={`${inputClass} tabular-nums`}
                      />
                    </Field>
                  ) : (
                    <button
                      type="button"
                      disabled={stage === "confirm"}
                      onClick={() => setShowDamaged({ ...showDamaged, [l.item_id]: true })}
                      className="min-h-11 self-end rounded-sm px-3 text-sm text-wine ring-1 ring-inset ring-wine/30"
                    >
                      Llegaron dañadas
                    </button>
                  )}
                  <p className="col-span-2 self-end text-xs tabular-nums text-ink/60 sm:col-span-1">Total recibido: {n}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <Field label="Nota (opcional)">
        <input name="note" maxLength={500} readOnly={stage === "confirm"} className={inputClass} placeholder="Ej. caja 1 de 2" />
      </Field>

      {stage === "edit" ? (
        <button type="button" onClick={review} className={buttonClasses("primary", "lg", "w-full sm:w-auto")}>
          Revisar recepción
        </button>
      ) : (
        <div className="space-y-2 rounded-md border border-wine/30 bg-surface p-3">
          <p className="font-medium">
            Vas a ingresar al inventario de {order.location_name}: {total} {total === 1 ? "pieza" : "piezas"} en total.
          </p>
          {totalDamaged ? (
            <p className="text-sm">
              {totalAvailable} disponibles y {totalDamaged} dañadas.
            </p>
          ) : null}
          <p className="text-xs text-ink/60">Una recepción confirmada no se edita. Si hay un error, el administrador la corrige.</p>
          <div className="flex flex-wrap gap-2">
            <SubmitButton size="lg">Confirmar recepción</SubmitButton>
            <button type="button" onClick={() => setStage("edit")} className={buttonClasses("ghost", "lg")}>
              Corregir
            </button>
          </div>
        </div>
      )}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <ActionMessage state={state} />
    </form>
  );
}
