/**
 * Validación y normalización de formularios de catálogo (servidor).
 * La base vuelve a validar (CHECK, UNIQUE, triggers): esto solo da mensajes claros.
 */
import type { Enums } from "@/types/database.types";

export const SKU_PATTERN = /^[A-Z0-9]+(-[A-Z0-9]+)*$/;
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const CODE_PATTERN = /^[A-Z0-9]{2,12}$/;

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/** Texto opcional: vacío → null. */
export function optionalText(value: FormDataEntryValue | null, max = 2000): string | null {
  const v = String(value ?? "").trim();
  if (!v) return null;
  return v.slice(0, max);
}

export function requiredText(value: FormDataEntryValue | null, label: string, max = 160): string {
  const v = String(value ?? "").trim();
  if (!v) throw new ValidationError(`${label} es obligatorio.`);
  if (v.length > max) throw new ValidationError(`${label} admite máximo ${max} caracteres.`);
  return v;
}

/**
 * Pesos (texto) → centavos (entero), sin aritmética de punto flotante.
 * "450" → 45000 · "450.5" → 45050 · "1,250.00" → 125000 · "" → null (precio por confirmar).
 * $0 no es un precio válido.
 */
export function parsePriceToCents(value: FormDataEntryValue | null): number | null {
  const raw = String(value ?? "").trim().replace(/[$\s,]/g, "");
  if (!raw) return null;
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(raw);
  if (!match) throw new ValidationError("Precio inválido. Usa un formato como 450 o 450.50 (MXN).");
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  if (cents <= 0) throw new ValidationError("El precio debe ser mayor que $0. Déjalo vacío si está por confirmar.");
  return cents;
}

/** Centavos → texto editable en pesos ("450.00"). */
export function centsToInput(cents: number | null): string {
  if (cents === null) return "";
  return `${Math.trunc(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

export function parseSku(value: FormDataEntryValue | null): string {
  const sku = String(value ?? "").trim().toUpperCase();
  if (!SKU_PATTERN.test(sku)) {
    throw new ValidationError("SKU inválido. Usa mayúsculas, números y guiones, por ejemplo MOR-A001-G-T7.");
  }
  return sku;
}

export function parseUnit(value: FormDataEntryValue | null): Enums<"product_unit"> {
  const v = String(value ?? "piece");
  if (v === "piece" || v === "pair" || v === "set") return v;
  throw new ValidationError("Unidad inválida.");
}

export function parseStatus(value: FormDataEntryValue | null): Enums<"product_status"> {
  const v = String(value ?? "");
  if (v === "draft" || v === "active" || v === "archived") return v;
  throw new ValidationError("Estado inválido.");
}

export class ValidationError extends Error {}

/** Traduce errores de PostgreSQL/PostgREST a mensajes para el panel. */
export function dbErrorMessage(error: { code?: string; message: string }): string {
  switch (error.code) {
    case "23505":
      if (error.message.includes("sku")) return "Ese SKU ya existe. Cada variante necesita un SKU único.";
      if (error.message.includes("slug")) return "Ya existe un producto con esa URL (slug). Cambia el nombre o el slug.";
      if (error.message.includes("code")) return "Ese código de producto ya existe.";
      return "Ya existe un registro con esos datos.";
    case "23514":
      // Los triggers de publicación lanzan mensajes en español; los CHECK, en inglés.
      return error.message.startsWith("new row")
        ? "Algún dato no cumple el formato requerido (precio, SKU, slug o código)."
        : error.message;
    case "42501":
      return "No tienes permiso para esta operación.";
    case "23503":
      // FK RESTRICT del inventario (Fase 3A): el historial no se pierde.
      if (error.message.includes("inventory_")) {
        return "No se puede borrar: tiene inventario registrado y su historial debe conservarse. Marca la variante como inactiva o archiva el producto.";
      }
      return "Referencia inválida (categoría o colección inexistente).";
    default:
      return "No se pudo guardar. Intenta de nuevo.";
  }
}
