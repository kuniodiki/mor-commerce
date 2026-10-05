/** Etiquetas de compras (seguras para el cliente: sin datos, solo vocabulario). */
import type { Enums } from "@/types/database.types";

export const PURCHASE_STATUS_LABELS: Record<Enums<"purchase_order_status">, string> = {
  draft: "Borrador",
  ordered: "Pedido",
  partially_received: "Parcialmente recibido",
  received: "Recibido",
  closed: "Cerrado",
  cancelled: "Cancelado",
};

export const PURCHASE_STATUS_TONES: Record<Enums<"purchase_order_status">, "neutral" | "info" | "warning" | "success" | "danger" | "wine"> = {
  draft: "neutral",
  ordered: "info",
  partially_received: "warning",
  received: "success",
  closed: "wine",
  cancelled: "danger",
};

export const SUPPLIER_KIND_LABELS: Record<Enums<"supplier_kind">, string> = {
  aliexpress: "AliExpress",
  direct: "Directo",
  marketplace: "Otro marketplace",
  domestic: "Nacional",
  other: "Otro",
};

/** Monedas operadas en Fase 3B (ambas con 2 decimales). La base admite cualquier código ISO de 3 letras. */
export const PURCHASE_CURRENCIES = ["MXN", "USD"] as const;
export type PurchaseCurrency = (typeof PURCHASE_CURRENCIES)[number];

/** Importe en unidades menores (2 decimales en MXN/USD) con su moneda original. Sin conversión. */
export function formatMinor(minor: number | null | undefined, currency: string): string {
  if (minor === null || minor === undefined) return "Sin capturar";
  return new Intl.NumberFormat("es-MX", { style: "currency", currency, currencyDisplay: "code" }).format(Number(minor) / 100);
}

/** Unidades menores → texto editable ("12.50"). */
export function minorToInput(minor: number | null | undefined): string {
  if (minor === null || minor === undefined) return "";
  const n = Number(minor);
  return `${Math.trunc(n / 100)}.${String(n % 100).padStart(2, "0")}`;
}
