"use client";

import { useActionState, useState } from "react";
import { ActionMessage, Field, SubmitButton, inputClass } from "@/components/panel/catalog/action-form";
import { buttonClasses } from "@/components/ui/button";
import {
  adjustInventory,
  openInventory,
  reclassifyInventory,
  type InventoryActionResult,
} from "@/lib/inventory/actions";

const initial: InventoryActionResult = { ok: false, message: null };

/**
 * Clave de idempotencia del formulario: se conserva en reintentos y dobles
 * toques (el servidor no duplica) y solo cambia tras un éxito confirmado.
 */
function useIdempotencyKey(state: InventoryActionResult): string {
  const [slot, setSlot] = useState(() => ({ at: state.at, key: crypto.randomUUID() }));
  // Ajuste de estado durante el render (patrón de React): nueva clave solo tras un éxito nuevo.
  if (state.ok && state.at !== slot.at) setSlot({ at: state.at, key: crypto.randomUUID() });
  return slot.key;
}

function Hidden({ values }: { values: Record<string, string> }) {
  return Object.entries(values).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />);
}

const qtyInput = `${inputClass} tabular-nums`;

export function OpeningForm({
  variantId,
  locationId,
  locationName,
  unitLabel,
}: {
  variantId: string;
  locationId: string;
  locationName: string;
  unitLabel: string;
}) {
  const [state, action] = useActionState(openInventory, initial);
  const key = useIdempotencyKey(state);
  const [stage, setStage] = useState<"edit" | "confirm">("edit");
  const [available, setAvailable] = useState("");
  const [damaged, setDamaged] = useState("0");
  const [error, setError] = useState<string | null>(null);

  const a = Number(available);
  const d = Number(damaged);

  function review() {
    if (!/^\d+$/.test(available.trim()) || !/^\d+$/.test(damaged.trim())) {
      setError("Escribe números enteros (0 o más) en disponibles y dañadas.");
      return;
    }
    setError(null);
    setStage("confirm");
  }

  return (
    <form action={action} className="space-y-3 rounded-sm bg-ivory-soft p-3">
      <Hidden values={{ variant_id: variantId, location_id: locationId, idempotency_key: key }} />
      <div className="grid grid-cols-2 gap-2">
        <Field label={`Disponibles (${unitLabel})`}>
          <input
            name="available"
            inputMode="numeric"
            pattern="[0-9]*"
            required
            value={available}
            onChange={(e) => setAvailable(e.target.value)}
            readOnly={stage === "confirm"}
            className={qtyInput}
          />
        </Field>
        <Field label={`Dañadas (${unitLabel})`}>
          <input
            name="damaged"
            inputMode="numeric"
            pattern="[0-9]*"
            required
            value={damaged}
            onChange={(e) => setDamaged(e.target.value)}
            readOnly={stage === "confirm"}
            className={qtyInput}
          />
        </Field>
      </div>
      <Field label="Nota (opcional)">
        <input name="note" maxLength={500} readOnly={stage === "confirm"} className={inputClass} placeholder="Ej. vitrina principal" />
      </Field>

      {stage === "edit" ? (
        <button type="button" onClick={review} className={buttonClasses("primary", "md", "w-full sm:w-auto")}>
          Revisar conteo
        </button>
      ) : (
        <div className="space-y-2 rounded-sm border border-wine/30 bg-surface p-3 text-sm">
          <p className="font-medium">
            {locationName}: disponible {a} · dañado {d} · total físico {a + d}
          </p>
          <p className="text-xs text-ink/60">
            El conteo inicial se registra una sola vez. Después, solo el administrador puede corregirlo con un ajuste.
          </p>
          <div className="flex flex-wrap gap-2">
            <SubmitButton>Confirmar conteo</SubmitButton>
            <button type="button" onClick={() => setStage("edit")} className={buttonClasses("ghost", "md")}>
              Corregir
            </button>
          </div>
        </div>
      )}
      {error ? (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : null}
      <ActionMessage state={state} />
    </form>
  );
}

export function AdjustForm({ variantId, locationId }: { variantId: string; locationId: string }) {
  const [state, action] = useActionState(adjustInventory, initial);
  const key = useIdempotencyKey(state);
  return (
    <form action={action} className="space-y-3 rounded-sm bg-ivory-soft p-3">
      <Hidden values={{ variant_id: variantId, location_id: locationId, idempotency_key: key }} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Field label="Existencia">
          <select name="bucket" className={inputClass} defaultValue="available">
            <option value="available">Disponible</option>
            <option value="damaged">Dañado</option>
          </select>
        </Field>
        <Field label="Operación">
          <select name="direction" className={inputClass} defaultValue="add">
            <option value="add">Sumar</option>
            <option value="remove">Restar</option>
          </select>
        </Field>
        <Field label="Cantidad">
          <input name="quantity" inputMode="numeric" pattern="[0-9]*" required className={qtyInput} />
        </Field>
        <Field label="Motivo">
          <select name="reason" className={inputClass} required defaultValue="">
            <option value="" disabled>
              Elegir…
            </option>
            <option value="found">Pieza encontrada (+)</option>
            <option value="missing">Pieza faltante (−)</option>
            <option value="count_correction">Corrección de conteo</option>
          </select>
        </Field>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Nota">
          <input name="note" maxLength={500} className={inputClass} />
        </Field>
        <Field label="Referencia (opcional)">
          <input name="reference" maxLength={120} className={inputClass} />
        </Field>
      </div>
      <SubmitButton>Registrar ajuste</SubmitButton>
      <ActionMessage state={state} />
    </form>
  );
}

export function ReclassifyForm({ variantId, locationId }: { variantId: string; locationId: string }) {
  const [state, action] = useActionState(reclassifyInventory, initial);
  const key = useIdempotencyKey(state);
  return (
    <form action={action} className="space-y-3 rounded-sm bg-ivory-soft p-3">
      <Hidden values={{ variant_id: variantId, location_id: locationId, idempotency_key: key }} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Field label="Dirección">
          <select name="direction" className={inputClass} defaultValue="to_damaged">
            <option value="to_damaged">Disponible → dañado</option>
            <option value="to_available">Dañado → disponible</option>
          </select>
        </Field>
        <Field label="Cantidad">
          <input name="quantity" inputMode="numeric" pattern="[0-9]*" required className={qtyInput} />
        </Field>
        <Field label="Motivo">
          <select name="reason" className={inputClass} required defaultValue="">
            <option value="" disabled>
              Elegir…
            </option>
            <option value="damaged">Pieza dañada</option>
            <option value="recovered">Pieza recuperada</option>
            <option value="count_correction">Corrección de conteo</option>
          </select>
        </Field>
      </div>
      <Field label="Nota">
        <input name="note" maxLength={500} className={inputClass} />
      </Field>
      <SubmitButton>Reclasificar</SubmitButton>
      <p className="text-[0.6875rem] text-ink/50">El total físico no cambia.</p>
      <ActionMessage state={state} />
    </form>
  );
}
