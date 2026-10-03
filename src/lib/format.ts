import { siteConfig } from "@/config/site";
import type { Cents } from "@/types/domain";

const currency = new Intl.NumberFormat(siteConfig.locale, {
  style: "currency",
  currency: siteConfig.currency,
  minimumFractionDigits: 2,
});

/** Formatea centavos MXN. `null` → "Precio por confirmar". */
export function formatMoney(cents: Cents | null): string {
  if (cents === null) return "Precio por confirmar";
  return currency.format(cents / 100);
}

const dateTime = new Intl.DateTimeFormat(siteConfig.locale, {
  timeZone: siteConfig.timeZone,
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

const dateOnly = new Intl.DateTimeFormat(siteConfig.locale, {
  timeZone: siteConfig.timeZone,
  day: "2-digit",
  month: "short",
  year: "numeric",
});

/** Fecha UTC (ISO) mostrada en America/Mexico_City. */
export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

export function formatDate(iso: string): string {
  return dateOnly.format(new Date(iso));
}

/**
 * Construye un SKU de variante: MOR-A001-G-T7
 * (prefijo-producto-acabado-talla). Los segmentos vacíos se omiten.
 */
export function buildSku(parts: {
  prefix?: string;
  productCode: string;
  finishCode?: string | null;
  sizeCode?: string | null;
}): string {
  return [parts.prefix ?? "MOR", parts.productCode, parts.finishCode, parts.sizeCode]
    .filter(Boolean)
    .join("-")
    .toUpperCase();
}
