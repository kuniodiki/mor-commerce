"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { DEMO_MODE_LABEL } from "@/config/demo";
import { formatMoney } from "@/lib/format";

/**
 * Resultado de "Confirmar venta" en modo demo.
 * Deja explícito que NO se registró ninguna venta ni cambió el inventario.
 */
export function DemoConfirmDialog({
  lines,
  totalCents,
  method,
  location,
  seller,
  onBack,
  onNewSale,
}: {
  lines: Array<{ name: string; detail: string; sku: string; quantity: number; amountCents: number }>;
  totalCents: number;
  method: string;
  location: string;
  seller: string;
  onBack: () => void;
  onNewSale: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="alertdialog" aria-modal="true" aria-labelledby="demo-confirm-title">
      <div className="absolute inset-0 bg-ink/55" aria-hidden />
      <div className="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-lg bg-surface shadow-sheet sm:max-w-md sm:rounded-lg">
        <div className="bg-wine px-4 py-2 text-center text-[0.6875rem] font-semibold tracking-[0.14em] text-ivory">
          {DEMO_MODE_LABEL}
        </div>
        <div className="overflow-y-auto px-5 py-5">
          <div className="flex items-start gap-3">
            <AlertTriangle aria-hidden className="mt-1 size-5 shrink-0 text-warning" />
            <div>
              <h2 id="demo-confirm-title" ref={headingRef} tabIndex={-1} className="font-display text-3xl leading-tight outline-none">
                Simulación terminada
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">
                <strong>Esta venta no se registró</strong> y el inventario <strong>no se modificó</strong>. Así se verá el
                resumen cuando el registro real esté disponible (Fase 4).
              </p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3 rounded-md bg-ivory-soft p-3 text-xs">
            <div>
              <dt className="text-ink/55">Ubicación</dt>
              <dd className="font-medium">{location}</dd>
            </div>
            <div>
              <dt className="text-ink/55">Vendedor</dt>
              <dd className="font-medium">{seller}</dd>
            </div>
            <div>
              <dt className="text-ink/55">Método de pago</dt>
              <dd className="font-medium">{method}</dd>
            </div>
            <div>
              <dt className="text-ink/55">Folio</dt>
              <dd className="font-medium italic text-ink/55">Sin folio (demo)</dd>
            </div>
          </dl>

          <ul className="mt-4 divide-y divide-ink/5 text-sm">
            {lines.map((l) => (
              <li key={l.sku} className="flex justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate">
                    {l.quantity} × {l.name}
                  </span>
                  <span className="block text-xs text-ink/50">{l.detail}</span>
                </span>
                <span className="tabular-nums">{formatMoney(l.amountCents)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex items-baseline justify-between border-t border-ink/10 pt-3">
            <span className="font-semibold">Total (demo)</span>
            <span className="text-xl font-semibold tabular-nums">{formatMoney(totalCents)}</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-ink/10 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <Button variant="outline" size="md" onClick={onBack}>
            Volver al ticket
          </Button>
          <Button variant="dark" size="md" onClick={onNewSale}>
            Nueva venta demo
          </Button>
        </div>
      </div>
    </div>
  );
}
