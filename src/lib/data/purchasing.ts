import "server-only";
/**
 * Lecturas de compras (Fase 3B) con la sesión del usuario.
 *
 * - Admin: tablas por RLS + RPC admin_* (únicas que devuelven costos).
 * - Recepción (admin u operation): SOLO RPC sanitizadas receiving_* /
 *   receipt_history, que nunca incluyen costo, subtotal, total ni moneda.
 * Las páginas de operation no importan las funciones admin_* de este módulo.
 */
import { productImageUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { Database, Enums, Tables } from "@/types/database.types";

type Fn = Database["public"]["Functions"];

export type PurchaseOrderStatus = Enums<"purchase_order_status">;
export type SupplierKind = Enums<"supplier_kind">;
export type Supplier = Tables<"suppliers">;
export type PurchaseOrderRow = Fn["admin_purchase_orders"]["Returns"][number];
export type ReceivingOrder = Fn["receiving_orders"]["Returns"][number];
export type ReceivingLine = Fn["receiving_order_lines"]["Returns"][number] & { imageUrl: string | null };
export type ReceiptHistoryRow = Fn["receipt_history"]["Returns"][number];

/** Detalle de admin (forma de admin_purchase_order_detail). Importes en unidades menores. */
export interface PurchaseOrderDetail {
  id: string;
  folio: string;
  status: PurchaseOrderStatus;
  currency: string;
  external_reference: string | null;
  order_date: string;
  notes: string | null;
  supplier: { id: string; name: string; kind: SupplierKind | null; active: boolean };
  destination: { id: string; code: string; name: string };
  created_at: string;
  created_by_name: string;
  ordered_at: string | null;
  ordered_by_name: string | null;
  closed_at: string | null;
  close_reason: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  subtotal_minor: number;
  items: Array<{
    id: string;
    variant_id: string;
    sku: string;
    product_name: string;
    finish: string | null;
    size: string | null;
    quantity_ordered: number;
    quantity_received: number;
    pending: number;
    unit_cost_minor: number | null;
    subtotal_minor: number | null;
  }>;
  receipts: Array<{
    id: string;
    folio: string;
    received_at: string;
    received_by_name: string;
    note: string | null;
    items: Array<{
      id: string;
      sku: string;
      product_name: string;
      quantity_available: number;
      quantity_damaged: number;
      corrected_available: number;
      corrected_damaged: number;
    }>;
    corrections: Array<{
      id: string;
      folio: string;
      reason: string;
      created_at: string;
      created_by_name: string;
      items: Array<{ sku: string; quantity_available: number; quantity_damaged: number }>;
    }>;
  }>;
}

// -----------------------------------------------------------------------------
// Admin
// -----------------------------------------------------------------------------
export async function listSuppliers(): Promise<Supplier[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("suppliers").select("*").order("active", { ascending: false }).order("name");
  if (error) throw error;
  return data;
}

export async function listPurchaseOrders(filters: {
  status?: PurchaseOrderStatus;
  supplierId?: string;
  search?: string;
}): Promise<PurchaseOrderRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_purchase_orders", {
    p_status: filters.status,
    p_supplier_id: filters.supplierId,
    p_search: filters.search,
  });
  if (error) throw error;
  return data ?? [];
}

export async function getPurchaseOrder(id: string): Promise<PurchaseOrderDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_purchase_order_detail", { p_order_id: id });
  if (error) throw error;
  return (data as unknown as PurchaseOrderDetail | null) ?? null;
}

/** Variantes que se pueden agregar a una orden (activas, producto no archivado). */
export async function getPurchasableVariants() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_variants")
    .select("id, sku, finish, size, active, products!inner(name, status)")
    .eq("active", true)
    .neq("products.status", "archived")
    .order("sku");
  if (error) throw error;
  return data.map((v) => ({
    id: v.id,
    label: `${v.sku} · ${v.products.name}${[v.finish, v.size].filter(Boolean).length ? ` (${[v.finish, v.size].filter(Boolean).join(", ")})` : ""}`,
  }));
}

export async function getActiveLocations() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("locations").select("id, code, name").eq("active", true).order("name");
  if (error) throw error;
  return data;
}

// -----------------------------------------------------------------------------
// Recepción (sin costos)
// -----------------------------------------------------------------------------
export async function getReceivingOrders(locationId: string): Promise<ReceivingOrder[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("receiving_orders", { p_location_id: locationId });
  if (error) throw error;
  return data ?? [];
}

/** null si la orden no existe o no está autorizada para esta persona. */
export async function getReceivingLines(orderId: string): Promise<ReceivingLine[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("receiving_order_lines", { p_order_id: orderId });
  if (error) {
    if (error.code === "42501") return null;
    throw error;
  }
  return (data ?? []).map((l) => ({ ...l, imageUrl: l.image_path ? productImageUrl(l.image_path) : null }));
}

export async function getReceiptHistory(locationId: string, orderId?: string, limit = 50): Promise<ReceiptHistoryRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("receipt_history", {
    p_location_id: locationId,
    p_order_id: orderId,
    p_limit: limit,
  });
  if (error) throw error;
  return data ?? [];
}
