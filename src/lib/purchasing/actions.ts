"use server";
/**
 * Server Actions de proveedores, compras y recepciones (Fase 3B).
 *
 * Capas de seguridad:
 *  1. Sesión verificada en servidor: administración → assertAdmin();
 *     recepción → assertReceiver() (admin u operation).
 *  2. RPC SECURITY DEFINER que vuelven a validar rol, ubicación, estado,
 *     cantidades e idempotencia. Totales y subtotales se calculan en la base.
 *  3. Costos solo en private.purchase_order_item_costs (sin acceso de la API).
 * El actor nunca viene del formulario: la base usa auth.uid().
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAdmin, assertReceiver } from "@/lib/auth/session";
import type { ActionResult } from "@/lib/catalog/admin-actions";
import { ValidationError, optionalText, requiredText } from "@/lib/catalog/parse";
import { createClient } from "@/lib/supabase/server";
import type { Enums } from "@/types/database.types";
import { PURCHASE_CURRENCIES } from "./labels";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SUPPLIER_KINDS = new Set(["aliexpress", "direct", "marketplace", "domestic", "other"]);

export type ReceiveResult = ActionResult & {
  replayed?: boolean;
  receipt?: {
    folio: string;
    status: Enums<"purchase_order_status">;
    location_name: string;
    total_available: number;
    total_damaged: number;
    lines: Array<{ sku: string; available: number; damaged: number; quantity_received: number; quantity_pending: number }>;
  };
};

function uuid(value: FormDataEntryValue | null, label: string): string {
  const v = String(value ?? "");
  if (!UUID.test(v)) throw new ValidationError(`${label} inválido.`);
  return v;
}

function quantity(value: FormDataEntryValue | null, label: string): number {
  const raw = String(value ?? "").trim();
  if (raw === "") return 0;
  if (!/^\d{1,6}$/.test(raw) || Number(raw) > 100_000) throw new ValidationError(`${label}: escribe un número entero (0 o más).`);
  return Number(raw);
}

/** Costo unitario en la moneda de la orden → unidades menores. Vacío = no capturado (null); 0 es válido. */
function parseCostToMinor(value: FormDataEntryValue | null): number | null {
  const raw = String(value ?? "").trim().replace(/[$\s,]/g, "");
  if (!raw) return null;
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(raw);
  if (!match) throw new ValidationError("Costo inválido. Usa un formato como 120 o 120.50 (puede ser 0).");
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

function purchaseErrorMessage(error: { code?: string; message: string }): string {
  const spanish = !/^(new row|duplicate key|null value|insert or update)/i.test(error.message);
  switch (error.code) {
    case "42501":
      return error.message.includes("ubicación") ? "No tienes asignada esta ubicación." : "No tienes permiso para esta operación.";
    case "23505":
      if (error.message.includes("suppliers_name_key")) return "Ya existe un proveedor con ese nombre.";
      return spanish ? error.message : "Ya existe un registro con esos datos.";
    case "23514":
      return spanish ? error.message : "Algún dato no cumple las reglas (cantidades o formato).";
    case "P0002":
    case "22023":
      return error.message;
    default:
      return "No se pudo completar la operación. Intenta de nuevo; si repites, no se duplicará.";
  }
}

async function run<T extends ActionResult>(
  authorize: () => Promise<unknown>,
  fn: () => Promise<T>,
  paths: string[],
): Promise<T | ActionResult> {
  try {
    await authorize();
    const result = await fn();
    for (const p of paths) revalidatePath(p, "layout");
    return result;
  } catch (error) {
    if (error instanceof ValidationError) return { ok: false, message: error.message, at: Date.now() };
    if (error instanceof Error && error.message === "No autorizado") {
      return { ok: false, message: "No tienes permiso para esta operación.", at: Date.now() };
    }
    if (error && typeof error === "object" && "message" in error && "code" in error) {
      return { ok: false, message: purchaseErrorMessage(error as { code?: string; message: string }), at: Date.now() };
    }
    console.error("[compras]", error);
    return { ok: false, message: "No se pudo completar la operación. Intenta de nuevo.", at: Date.now() };
  }
}

const ok = (message: string): ActionResult => ({ ok: true, message, at: Date.now() });
const PURCHASE_PATHS = ["/panel/compras", "/panel/recepciones", "/panel/proveedores", "/panel/inventario"];

// -----------------------------------------------------------------------------
// Proveedores (admin)
// -----------------------------------------------------------------------------
function supplierFields(formData: FormData) {
  const kind = String(formData.get("kind") ?? "");
  if (kind && !SUPPLIER_KINDS.has(kind)) throw new ValidationError("Tipo de proveedor inválido.");
  const url = optionalText(formData.get("url"), 500);
  if (url && !/^https?:\/\//i.test(url)) throw new ValidationError("La URL debe empezar con https://");
  return {
    name: requiredText(formData.get("name"), "El nombre de la tienda/proveedor", 120),
    kind: (kind || null) as Enums<"supplier_kind"> | null,
    url,
    contact: optionalText(formData.get("contact"), 300),
    notes: optionalText(formData.get("notes"), 2000),
  };
}

export async function createSupplier(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(async () => assertAdmin(), async () => {
    const session = await assertAdmin();
    const supabase = await createClient();
    const { error } = await supabase.from("suppliers").insert({ ...supplierFields(formData), created_by: session.userId });
    if (error) throw error;
    return ok("Proveedor creado.");
  }, PURCHASE_PATHS);
}

export async function updateSupplier(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(assertAdmin, async () => {
    const supabase = await createClient();
    const { error, count } = await supabase
      .from("suppliers")
      .update(supplierFields(formData), { count: "exact" })
      .eq("id", uuid(formData.get("supplier_id"), "Proveedor"));
    if (error) throw error;
    if (!count) throw new ValidationError("No se encontró el proveedor.");
    return ok("Proveedor actualizado.");
  }, PURCHASE_PATHS);
}

export async function setSupplierActive(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(assertAdmin, async () => {
    const active = String(formData.get("active")) === "true";
    const supabase = await createClient();
    const { error } = await supabase
      .from("suppliers")
      .update({ active })
      .eq("id", uuid(formData.get("supplier_id"), "Proveedor"));
    if (error) throw error;
    return ok(active ? "Proveedor activado." : "Proveedor desactivado (se conserva su historial).");
  }, PURCHASE_PATHS);
}

// -----------------------------------------------------------------------------
// Órdenes (admin)
// -----------------------------------------------------------------------------
function headerFields(formData: FormData) {
  const currency = String(formData.get("currency") ?? "");
  if (!(PURCHASE_CURRENCIES as readonly string[]).includes(currency)) throw new ValidationError("Elige MXN o USD.");
  const date = String(formData.get("order_date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ValidationError("Fecha de pedido inválida.");
  return {
    p_supplier_id: uuid(formData.get("supplier_id"), "Proveedor"),
    p_destination_id: uuid(formData.get("destination_id"), "Ubicación destino"),
    p_currency: currency,
    p_order_date: date,
    p_external_reference: optionalText(formData.get("external_reference"), 120) ?? undefined,
    p_notes: optionalText(formData.get("notes"), 2000) ?? undefined,
  };
}

export async function createPurchaseOrder(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  let createdId: string | null = null;
  const result = await run(assertAdmin, async () => {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_purchase_order_create", headerFields(formData));
    if (error) throw error;
    createdId = (data as { id: string }).id;
    return ok("Borrador creado.");
  }, PURCHASE_PATHS);
  if (createdId) redirect(`/panel/compras/${createdId}`);
  return result;
}

export async function updatePurchaseOrder(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(assertAdmin, async () => {
    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_purchase_order_update", {
      p_order_id: uuid(formData.get("order_id"), "Orden"),
      ...headerFields(formData),
    });
    if (error) throw error;
    return ok("Encabezado guardado.");
  }, PURCHASE_PATHS);
}

export async function addPurchaseItem(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(assertAdmin, async () => {
    const qty = quantity(formData.get("quantity"), "Cantidad");
    if (qty < 1) throw new ValidationError("Cantidad: debe ser mayor que 0.");
    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_purchase_order_add_item", {
      p_order_id: uuid(formData.get("order_id"), "Orden"),
      p_variant_id: uuid(formData.get("variant_id"), "SKU"),
      p_quantity: qty,
      p_unit_cost_minor: parseCostToMinor(formData.get("unit_cost")) ?? undefined,
    });
    if (error) throw error;
    return ok("Línea agregada.");
  }, PURCHASE_PATHS);
}

export async function updatePurchaseItem(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(assertAdmin, async () => {
    const qty = quantity(formData.get("quantity"), "Cantidad");
    if (qty < 1) throw new ValidationError("Cantidad: debe ser mayor que 0.");
    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_purchase_order_update_item", {
      p_item_id: uuid(formData.get("item_id"), "Línea"),
      p_quantity: qty,
      p_unit_cost_minor: parseCostToMinor(formData.get("unit_cost")) ?? undefined,
    });
    if (error) throw error;
    return ok("Línea guardada.");
  }, PURCHASE_PATHS);
}

export async function removePurchaseItem(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(assertAdmin, async () => {
    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_purchase_order_remove_item", { p_item_id: uuid(formData.get("item_id"), "Línea") });
    if (error) throw error;
    return ok("Línea quitada.");
  }, PURCHASE_PATHS);
}

export async function confirmPurchaseOrder(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(assertAdmin, async () => {
    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_purchase_order_confirm", { p_order_id: uuid(formData.get("order_id"), "Orden") });
    if (error) throw error;
    return ok("Pedido confirmado. Ya aparece en Recepciones.");
  }, PURCHASE_PATHS);
}

export async function cancelPurchaseOrder(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(assertAdmin, async () => {
    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_purchase_order_cancel", {
      p_order_id: uuid(formData.get("order_id"), "Orden"),
      p_reason: requiredText(formData.get("reason"), "El motivo", 500),
    });
    if (error) throw error;
    return ok("Orden cancelada.");
  }, PURCHASE_PATHS);
}

export async function closePurchaseOrder(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(assertAdmin, async () => {
    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_purchase_order_close", {
      p_order_id: uuid(formData.get("order_id"), "Orden"),
      p_reason: requiredText(formData.get("reason"), "El motivo", 500),
    });
    if (error) throw error;
    return ok("Orden cerrada; el remanente ya no se recibirá.");
  }, PURCHASE_PATHS);
}

/** Corrección de una recepción por error de captura (solo admin). */
export async function correctReceipt(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return run(assertAdmin, async () => {
    const lines = collectLines(formData, "corr", "receipt_item_id");
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("purchase_receipt_correct", {
      p_receipt_id: uuid(formData.get("receipt_id"), "Recepción"),
      p_lines: lines,
      p_reason: requiredText(formData.get("reason"), "El motivo", 500),
      p_idempotency_key: uuid(formData.get("idempotency_key"), "Clave de operación"),
    });
    if (error) throw error;
    const r = data as { folio: string; replayed?: boolean };
    return ok(r.replayed ? `Corrección ${r.folio} ya estaba registrada; no se duplicó.` : `Corrección ${r.folio} registrada.`);
  }, PURCHASE_PATHS);
}

// -----------------------------------------------------------------------------
// Recepción (admin u operation)
// -----------------------------------------------------------------------------
/** Lee campos `<prefix>_available_<id>` / `<prefix>_damaged_<id>`; omite líneas en 0. */
function collectLines(formData: FormData, prefix: string, idKey: "item_id" | "receipt_item_id") {
  const ids = new Set<string>();
  for (const key of formData.keys()) {
    const m = new RegExp(`^${prefix}_(available|damaged)_(.+)$`).exec(key);
    if (m) ids.add(m[2]);
  }
  const lines = [...ids]
    .map((id) => ({
      [idKey]: uuid(id, "Línea"),
      available: quantity(formData.get(`${prefix}_available_${id}`), "Disponible"),
      damaged: quantity(formData.get(`${prefix}_damaged_${id}`), "Dañado"),
    }))
    .filter((l) => l.available + l.damaged > 0);
  if (!lines.length) throw new ValidationError("Indica al menos una pieza recibida.");
  return lines;
}

export async function receivePurchase(_prev: ReceiveResult, formData: FormData): Promise<ReceiveResult> {
  return run(assertReceiver, async (): Promise<ReceiveResult> => {
    const lines = collectLines(formData, "rcv", "item_id");
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("purchase_receive", {
      p_order_id: uuid(formData.get("order_id"), "Orden"),
      p_lines: lines,
      p_idempotency_key: uuid(formData.get("idempotency_key"), "Clave de operación"),
      p_note: optionalText(formData.get("note"), 500) ?? undefined,
    });
    if (error) throw error;
    const r = data as unknown as NonNullable<ReceiveResult["receipt"]> & { replayed?: boolean };
    return {
      ok: true,
      replayed: Boolean(r.replayed),
      message: r.replayed ? `Recepción ${r.folio} ya estaba registrada; no se duplicó.` : `Recepción ${r.folio} registrada.`,
      receipt: {
        folio: r.folio,
        status: r.status,
        location_name: r.location_name,
        total_available: r.total_available,
        total_damaged: r.total_damaged,
        lines: r.lines.map((l) => ({
          sku: l.sku,
          available: l.available,
          damaged: l.damaged,
          quantity_received: l.quantity_received,
          quantity_pending: l.quantity_pending,
        })),
      },
      at: Date.now(),
    };
  }, PURCHASE_PATHS) as Promise<ReceiveResult>;
}
