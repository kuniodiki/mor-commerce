"use server";
/**
 * Server Actions de inventario (Fase 3A).
 *
 * Capas de seguridad:
 *  1. Sesión verificada en servidor: apertura → admin u operation activos;
 *     ajuste y reclasificación → solo admin.
 *  2. La RPC (SECURITY DEFINER) vuelve a validar actor, rol, ubicación,
 *     variante, cantidades e idempotencia. El navegador no escribe tablas.
 *  3. CHECK ≥ 0 en la base como última barrera.
 * El actor nunca viene del formulario: la RPC usa auth.uid().
 */
import { revalidatePath } from "next/cache";
import { assertAdmin, assertCatalogManager } from "@/lib/auth/session";
import type { ActionResult } from "@/lib/catalog/admin-actions";
import { ValidationError, optionalText } from "@/lib/catalog/parse";
import { createClient } from "@/lib/supabase/server";
import type { Enums } from "@/types/database.types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_QTY = 100_000;

export type InventoryActionResult = ActionResult & {
  /** El servidor reconoció un reintento con la misma clave: no se duplicó nada. */
  replayed?: boolean;
};

function uuid(value: FormDataEntryValue | null, label: string): string {
  const v = String(value ?? "");
  if (!UUID.test(v)) throw new ValidationError(`${label} inválido.`);
  return v;
}

function quantity(value: FormDataEntryValue | null, label: string, { allowZero }: { allowZero: boolean }): number {
  const raw = String(value ?? "").trim();
  if (!/^\d+$/.test(raw)) throw new ValidationError(`${label}: escribe un número entero (0 o más).`);
  const n = Number(raw);
  if (n > MAX_QTY) throw new ValidationError(`${label}: máximo ${MAX_QTY.toLocaleString("es-MX")}.`);
  if (!allowZero && n === 0) throw new ValidationError(`${label}: debe ser mayor que 0.`);
  return n;
}

function inventoryErrorMessage(error: { code?: string; message: string }): string {
  switch (error.code) {
    case "42501":
      return error.message.includes("ubicación")
        ? "No tienes asignada esta ubicación."
        : "No tienes permiso para esta operación.";
    case "23505":
      return "Esta variante ya tiene conteo inicial en esta ubicación. Para corregirlo, pide un ajuste al administrador.";
    case "23514":
      return "La operación dejaría existencias negativas.";
    case "P0002":
      return "Primero registra el conteo inicial de esta variante.";
    case "22023":
      // Mensajes de la RPC en español (validación de datos o clave reutilizada).
      return error.message;
    default:
      return "No se pudo registrar. Intenta de nuevo; si repites, no se duplicará.";
  }
}

async function run(
  authorize: () => Promise<unknown>,
  fn: () => Promise<InventoryActionResult>,
): Promise<InventoryActionResult> {
  try {
    await authorize();
    const result = await fn();
    revalidatePath("/panel/inventario", "layout");
    return result;
  } catch (error) {
    if (error instanceof ValidationError) return { ok: false, message: error.message, at: Date.now() };
    if (error instanceof Error && error.message === "No autorizado") {
      return { ok: false, message: "No tienes permiso para esta operación.", at: Date.now() };
    }
    if (error && typeof error === "object" && "message" in error && "code" in error) {
      return { ok: false, message: inventoryErrorMessage(error as { code?: string; message: string }), at: Date.now() };
    }
    console.error("[inventario]", error);
    return { ok: false, message: "No se pudo registrar. Intenta de nuevo.", at: Date.now() };
  }
}

function success(message: string, data: { replayed?: boolean } | null): InventoryActionResult {
  const replayed = Boolean(data?.replayed);
  return {
    ok: true,
    message: replayed ? `${message} (ya estaba registrado; no se duplicó).` : message,
    replayed,
    at: Date.now(),
  };
}

/** Conteo físico inicial: una sola vez por variante + ubicación. */
export async function openInventory(_prev: InventoryActionResult, formData: FormData): Promise<InventoryActionResult> {
  return run(assertCatalogManager, async () => {
    const available = quantity(formData.get("available"), "Disponibles", { allowZero: true });
    const damaged = quantity(formData.get("damaged"), "Dañadas", { allowZero: true });
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("inventory_open", {
      p_variant_id: uuid(formData.get("variant_id"), "Variante"),
      p_location_id: uuid(formData.get("location_id"), "Ubicación"),
      p_available: available,
      p_damaged: damaged,
      p_idempotency_key: uuid(formData.get("idempotency_key"), "Clave de operación"),
      p_note: optionalText(formData.get("note"), 500) ?? undefined,
    });
    if (error) throw error;
    return success(`Conteo registrado: ${available} disponibles, ${damaged} dañadas.`, data as { replayed?: boolean });
  });
}

const ADJUST_REASONS = new Set<Enums<"inventory_reason">>(["found", "missing", "count_correction"]);

/** Ajuste administrativo ± (solo admin). */
export async function adjustInventory(_prev: InventoryActionResult, formData: FormData): Promise<InventoryActionResult> {
  return run(assertAdmin, async () => {
    const bucket = String(formData.get("bucket"));
    if (bucket !== "available" && bucket !== "damaged") throw new ValidationError("Elige disponible o dañado.");
    const reason = String(formData.get("reason")) as Enums<"inventory_reason">;
    if (!ADJUST_REASONS.has(reason)) throw new ValidationError("Elige un motivo.");
    const direction = String(formData.get("direction"));
    if (direction !== "add" && direction !== "remove") throw new ValidationError("Elige sumar o restar.");
    const qty = quantity(formData.get("quantity"), "Cantidad", { allowZero: false });
    const delta = direction === "add" ? qty : -qty;

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("inventory_adjust", {
      p_variant_id: uuid(formData.get("variant_id"), "Variante"),
      p_location_id: uuid(formData.get("location_id"), "Ubicación"),
      p_bucket: bucket,
      p_delta: delta,
      p_reason: reason,
      p_idempotency_key: uuid(formData.get("idempotency_key"), "Clave de operación"),
      p_note: optionalText(formData.get("note"), 500) ?? undefined,
      p_reference: optionalText(formData.get("reference"), 120) ?? undefined,
    });
    if (error) throw error;
    return success(`Ajuste registrado (${delta > 0 ? "+" : ""}${delta}).`, data as { replayed?: boolean });
  });
}

/** Reclasificación disponible ↔ dañado (solo admin). Conserva el total físico. */
export async function reclassifyInventory(_prev: InventoryActionResult, formData: FormData): Promise<InventoryActionResult> {
  return run(assertAdmin, async () => {
    const direction = String(formData.get("direction"));
    if (direction !== "to_damaged" && direction !== "to_available") throw new ValidationError("Elige la dirección.");
    const reason = String(formData.get("reason")) as Enums<"inventory_reason">;
    if (!["damaged", "recovered", "count_correction"].includes(reason)) throw new ValidationError("Elige un motivo.");
    const qty = quantity(formData.get("quantity"), "Cantidad", { allowZero: false });

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("inventory_reclassify", {
      p_variant_id: uuid(formData.get("variant_id"), "Variante"),
      p_location_id: uuid(formData.get("location_id"), "Ubicación"),
      p_from_bucket: direction === "to_damaged" ? "available" : "damaged",
      p_to_bucket: direction === "to_damaged" ? "damaged" : "available",
      p_quantity: qty,
      p_reason: reason,
      p_idempotency_key: uuid(formData.get("idempotency_key"), "Clave de operación"),
      p_note: optionalText(formData.get("note"), 500) ?? undefined,
    });
    if (error) throw error;
    return success(
      `${qty} ${direction === "to_damaged" ? "pasan a dañado" : "vuelven a disponible"}.`,
      data as { replayed?: boolean },
    );
  });
}
