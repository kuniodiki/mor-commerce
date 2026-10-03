"use client";

import { ChevronRight, MapPin, Search, ShoppingBag, Trash2, User } from "lucide-react";
import { useMemo, useReducer, useState } from "react";
import { DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NEXT_PHASE_LABEL } from "@/config/demo";
import type { VariantRow } from "@/lib/data/operations";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import type { PaymentMethod } from "@/types/domain";
import { usePanel } from "../panel-context";
import { available } from "../scope";
import { paymentLabel } from "../views/sales-view";
import { cartReducer } from "./cart";
import { DemoConfirmDialog } from "./demo-confirm-dialog";
import { QuantityStepper } from "./quantity-stepper";
import { VariantSheet } from "./variant-sheet";

const PAYMENT_METHODS: PaymentMethod[] = ["efectivo", "transferencia", "terminal", "link"];

/**
 * POS — MODO DEMO.
 * Flujo completo en interfaz: buscar → variante → cantidad → ticket → pago →
 * confirmar. Confirmar NO registra la venta ni modifica inventario.
 */
export function PosView() {
  const { data, user, activeLocation } = usePanel();
  const [query, setQuery] = useState("");
  const [cart, dispatch] = useReducer(cartReducer, []);
  const [openProductId, setOpenProductId] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [confirming, setConfirming] = useState(false);

  const locationId = activeLocation?.id;

  /** Stock demo disponible en la ubicación activa. */
  const stockAt = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of data.inventory) if (b.locationId === locationId) map.set(b.variantId, available(b));
    return map;
  }, [data.inventory, locationId]);

  const inCart = (variantId: string) => cart.find((l) => l.variantId === variantId)?.quantity ?? 0;
  const remaining = (variantId: string) => (stockAt.get(variantId) ?? 0) - inCart(variantId);

  const products = useMemo(() => {
    const q = query.trim().toLowerCase();
    const groups = new Map<string, VariantRow[]>();
    for (const v of data.variants) {
      if (q && !v.productName.toLowerCase().includes(q) && !v.sku.toLowerCase().includes(q)) continue;
      groups.set(v.productId, [...(groups.get(v.productId) ?? []), v]);
    }
    return [...groups.values()];
  }, [data.variants, query]);

  const lines = cart.map((l) => ({ ...l, v: data.variants.find((x) => x.variantId === l.variantId)! }));
  const subtotal = lines.reduce((acc, l) => acc + (l.v.priceCents ?? 0) * l.quantity, 0);
  const discount = 0;
  const total = subtotal - discount;
  const units = lines.reduce((acc, l) => acc + l.quantity, 0);
  const canConfirm = lines.length > 0 && method !== null;

  const openProduct = openProductId ? data.variants.filter((v) => v.productId === openProductId) : null;

  const resetSale = () => {
    dispatch({ type: "clear" });
    setMethod(null);
    setConfirming(false);
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl leading-tight md:text-4xl">Nueva venta</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/60">
            <span className="inline-flex items-center gap-1">
              <MapPin aria-hidden className="size-3.5" /> {activeLocation?.name ?? "—"}
            </span>
            <span className="inline-flex items-center gap-1">
              <User aria-hidden className="size-3.5" /> {user?.name ?? "—"}
            </span>
            <DemoBadge />
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_24rem] lg:items-start">
        {/* Catálogo */}
        <section aria-labelledby="h-buscar" className="min-w-0">
          <h2 id="h-buscar" className="sr-only">
            Buscar producto
          </h2>
          <label className="relative block">
            <span className="sr-only">Buscar producto o SKU</span>
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-ink/40" />
            <input
              type="search"
              inputMode="search"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar producto o SKU"
              className="h-13 w-full rounded-sm border border-ink/15 bg-surface pl-11 pr-3 text-base shadow-panel"
            />
          </label>

          <ul className="mt-3 divide-y divide-ink/5 overflow-hidden rounded-md bg-surface shadow-panel">
            {products.map((variants) => {
              const first = variants[0];
              const stock = variants.reduce((acc, v) => acc + Math.max(0, remaining(v.variantId)), 0);
              return (
                <li key={first.productId}>
                  <button
                    type="button"
                    onClick={() => setOpenProductId(first.productId)}
                    className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left hover:bg-ink/[0.02] active:bg-ink/5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{first.productName}</span>
                      <span className="block text-xs text-ink/55">
                        {first.categoryName} · {variants.length} {variants.length === 1 ? "variante" : "variantes"}
                      </span>
                    </span>
                    <span className="text-right text-xs">
                      <span className="block font-semibold tabular-nums">{formatMoney(first.priceCents)}</span>
                      <span className={stock > 0 ? "text-ink/55" : "text-danger"}>
                        {stock > 0 ? `${stock} disp.` : "Sin stock"}
                      </span>
                    </span>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-ink/35" />
                  </button>
                </li>
              );
            })}
            {products.length === 0 ? (
              <li className="px-4 py-10 text-center text-sm text-ink/55">Sin resultados para “{query}”.</li>
            ) : null}
          </ul>
          <p className="mt-2 text-[0.6875rem] text-ink/50">Precios y existencias de prueba en {activeLocation?.name}.</p>
        </section>

        {/* Ticket */}
        <section id="ticket" aria-labelledby="h-ticket" className="scroll-mt-32 rounded-md bg-surface shadow-panel lg:sticky lg:top-28">
          <div className="flex items-center justify-between border-b border-ink/10 px-4 py-3">
            <h2 id="h-ticket" className="text-sm font-semibold">
              Ticket <span className="font-normal text-ink/55">· {units} {units === 1 ? "pieza" : "piezas"}</span>
            </h2>
            {lines.length ? (
              <button type="button" onClick={() => dispatch({ type: "clear" })} className="text-xs text-ink/55 hover:text-danger">
                Vaciar
              </button>
            ) : null}
          </div>

          {lines.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-10 text-center text-sm text-ink/55">
              <ShoppingBag aria-hidden className="mb-2 size-6 text-ink/30" />
              Agrega productos desde la búsqueda.
            </div>
          ) : (
            <ul className="divide-y divide-ink/5">
              {lines.map(({ v, quantity }) => (
                <li key={v.variantId} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{v.productName}</p>
                      <p className="text-xs text-ink/55">
                        {[v.finish, v.size && `Talla ${v.size}`].filter(Boolean).join(" · ")}
                      </p>
                      <p className="font-mono text-[0.6875rem] text-ink/45">{v.sku}</p>
                    </div>
                    <p className="text-sm font-semibold tabular-nums">{formatMoney((v.priceCents ?? 0) * quantity)}</p>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <QuantityStepper
                      label={`Cantidad de ${v.productName}`}
                      value={quantity}
                      max={stockAt.get(v.variantId) ?? 0}
                      min={0}
                      onDecrement={() => dispatch({ type: "decrement", variantId: v.variantId })}
                      onIncrement={() =>
                        dispatch({ type: "increment", variantId: v.variantId, max: stockAt.get(v.variantId) ?? 0 })
                      }
                    />
                    <button
                      type="button"
                      onClick={() => dispatch({ type: "remove", variantId: v.variantId })}
                      className="flex size-11 items-center justify-center text-ink/50 hover:text-danger"
                      aria-label={`Eliminar ${v.productName}`}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <dl className="space-y-1.5 border-t border-ink/10 px-4 py-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink/60">Subtotal</dt>
              <dd className="tabular-nums">{formatMoney(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink/60">
                Descuento <span className="text-[0.6875rem] text-ink/45">({NEXT_PHASE_LABEL.toLowerCase()})</span>
              </dt>
              <dd className="tabular-nums">{formatMoney(discount)}</dd>
            </div>
            <div className="flex items-baseline justify-between pt-1">
              <dt className="font-semibold">Total</dt>
              <dd className="text-xl font-semibold tabular-nums">{formatMoney(total)}</dd>
            </div>
          </dl>

          <fieldset className="border-t border-ink/10 px-4 py-3">
            <legend className="mb-2 pt-3 text-xs font-medium text-ink/60">Método de pago (demo)</legend>
            <div className="grid grid-cols-2 gap-2">
              {PAYMENT_METHODS.map((m) => (
                <label
                  key={m}
                  className={cn(
                    "flex h-11 cursor-pointer items-center justify-center rounded-sm border text-sm",
                    method === m ? "border-wine bg-wine text-ivory" : "border-ink/15 hover:border-ink/40",
                  )}
                >
                  <input type="radio" name="metodo" value={m} checked={method === m} onChange={() => setMethod(m)} className="sr-only" />
                  {paymentLabel[m]}
                </label>
              ))}
            </div>
            <p className="mt-2 text-[0.6875rem] text-ink/50">
              Registrar el método no confirma el cobro. No se capturan tarjetas.
            </p>
          </fieldset>

          <div className="border-t border-ink/10 p-4">
            <Button size="lg" className="w-full" disabled={!canConfirm} onClick={() => setConfirming(true)}>
              Confirmar venta (demo)
            </Button>
            {!canConfirm ? (
              <p className="mt-2 text-center text-[0.6875rem] text-ink/50">
                {lines.length === 0 ? "Agrega al menos un producto." : "Selecciona un método de pago."}
              </p>
            ) : null}
          </div>
        </section>
      </div>

      {/* Resumen fijo en móvil (encima de la barra de navegación) */}
      {lines.length > 0 ? (
        <>
          <div className="h-16 lg:hidden" aria-hidden />
          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-ink/10 bg-ink px-4 py-2.5 text-ivory lg:hidden">
            <a href="#ticket" className="flex items-center justify-between gap-3">
              <span className="text-xs text-ivory/70">
                {units} {units === 1 ? "pieza" : "piezas"}
                <span className="ml-2 text-base font-semibold tabular-nums text-ivory">{formatMoney(total)}</span>
              </span>
              <span className="inline-flex h-10 items-center rounded-xs bg-wine px-4 text-sm font-medium">Ver ticket</span>
            </a>
          </div>
        </>
      ) : null}

      {openProduct ? (
        <VariantSheet
          key={openProductId}
          productName={openProduct[0].productName}
          variants={openProduct}
          stockOf={remaining}
          onClose={() => setOpenProductId(null)}
          onAdd={(variantId, quantity) => {
            dispatch({ type: "add", variantId, quantity, max: stockAt.get(variantId) ?? 0 });
            setOpenProductId(null);
          }}
        />
      ) : null}

      {confirming && method ? (
        <DemoConfirmDialog
          lines={lines.map(({ v, quantity }) => ({
            name: v.productName,
            detail: [v.finish, v.size && `Talla ${v.size}`].filter(Boolean).join(" · "),
            sku: v.sku,
            quantity,
            amountCents: (v.priceCents ?? 0) * quantity,
          }))}
          totalCents={total}
          method={paymentLabel[method]}
          location={activeLocation?.name ?? "—"}
          seller={user?.name ?? "—"}
          onBack={() => setConfirming(false)}
          onNewSale={resetSale}
        />
      ) : null}
    </>
  );
}
