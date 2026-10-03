"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { VariantRow } from "@/lib/data/operations";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { QuantityStepper } from "./quantity-stepper";

/**
 * Hoja inferior (móvil) / diálogo (escritorio) para elegir variante y cantidad.
 * `stockOf` devuelve las unidades demo disponibles para agregar (ya descontando
 * lo que está en el carrito).
 */
export function VariantSheet({
  productName,
  variants,
  stockOf,
  onAdd,
  onClose,
}: {
  productName: string;
  variants: VariantRow[];
  stockOf: (variantId: string) => number;
  onAdd: (variantId: string, quantity: number) => void;
  onClose: () => void;
}) {
  const firstAvailable = variants.find((v) => stockOf(v.variantId) > 0) ?? null;
  const [selectedId, setSelectedId] = useState<string | null>(firstAvailable?.variantId ?? null);
  const [qty, setQty] = useState(1);
  const max = selectedId ? stockOf(selectedId) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={`Agregar ${productName}`}>
      <button type="button" aria-label="Cerrar" className="absolute inset-0 bg-ink/45" onClick={onClose} />
      <div className="relative flex max-h-[88dvh] w-full flex-col rounded-t-lg bg-surface shadow-sheet sm:max-w-md sm:rounded-lg">
        <div className="flex items-start justify-between gap-3 border-b border-ink/10 px-4 py-3">
          <div>
            <p className="text-xs text-ink/55">Seleccionar variante</p>
            <p className="font-display text-2xl leading-tight">{productName}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-2 flex size-11 items-center justify-center">
            <X className="size-5" />
          </button>
        </div>

        <fieldset className="flex-1 overflow-y-auto px-4 py-3">
          <legend className="sr-only">Variantes</legend>
          <ul className="space-y-2">
            {variants.map((v) => {
              const stock = stockOf(v.variantId);
              const selected = v.variantId === selectedId;
              return (
                <li key={v.variantId}>
                  <label
                    className={cn(
                      "flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-sm border px-3 py-2",
                      selected ? "border-wine bg-wine/5" : "border-ink/15",
                      stock <= 0 && "cursor-not-allowed opacity-45",
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="variant"
                        className="size-4 accent-wine"
                        checked={selected}
                        disabled={stock <= 0}
                        onChange={() => {
                          setSelectedId(v.variantId);
                          setQty(1);
                        }}
                      />
                      <span>
                        <span className="block text-sm font-medium">
                          {[v.finish, v.size && `Talla ${v.size}`].filter(Boolean).join(" · ") || "Única"}
                        </span>
                        <span className="block font-mono text-[0.6875rem] text-ink/50">{v.sku}</span>
                      </span>
                    </span>
                    <span className="text-right text-xs">
                      <span className="block font-semibold tabular-nums">{formatMoney(v.priceCents)}</span>
                      <span className={stock > 0 ? "text-ink/55" : "text-danger"}>
                        {stock > 0 ? `${stock} disp.` : "Sin stock"}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>

        <div className="flex items-center gap-3 border-t border-ink/10 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <QuantityStepper
            label="Cantidad"
            value={qty}
            max={Math.max(1, max)}
            onDecrement={() => setQty((q) => Math.max(1, q - 1))}
            onIncrement={() => setQty((q) => Math.min(max, q + 1))}
          />
          <Button
            size="lg"
            className="flex-1"
            disabled={!selectedId || max <= 0}
            onClick={() => selectedId && onAdd(selectedId, qty)}
          >
            Agregar al ticket
          </Button>
        </div>
      </div>
    </div>
  );
}
