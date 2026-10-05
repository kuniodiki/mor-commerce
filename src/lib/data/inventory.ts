import "server-only";
/**
 * Lecturas de inventario (Fase 3A) con la sesión del usuario.
 * RLS: admin ve todas las ubicaciones; operation solo las asignadas; seller y
 * anónimos no reciben filas. Sin costos.
 */
import { createClient } from "@/lib/supabase/server";
import type { Database, Enums } from "@/types/database.types";

export type InventoryStatus = "uncounted" | "out" | "in_stock";

export interface InventoryRow {
  variantId: string;
  productId: string;
  productName: string;
  productStatus: Enums<"product_status">;
  unit: Enums<"product_unit">;
  sku: string;
  finish: string | null;
  size: string | null;
  variantActive: boolean;
  /** null = sin contar (no existe apertura en esta ubicación). */
  balance: { available: number; damaged: number; onHand: number; openedAt: string } | null;
  status: InventoryStatus;
  /** Se puede registrar el conteo inicial (variante activa, producto no archivado, sin apertura). */
  canOpen: boolean;
}

export interface InventorySummary {
  counted: number;
  uncounted: number;
  out: number;
  available: number;
  damaged: number;
}

export type InventoryHistoryRow = Database["public"]["Functions"]["inventory_history"]["Returns"][number];
export type ReconciliationRow = Database["public"]["Functions"]["admin_inventory_reconciliation"]["Returns"][number];

export async function getInventory(locationId: string): Promise<{ rows: InventoryRow[]; summary: InventorySummary }> {
  const supabase = await createClient();
  const [variantsRes, balancesRes] = await Promise.all([
    supabase
      .from("product_variants")
      .select("id, sku, finish, size, active, products!inner(id, name, status, unit)")
      .order("sku"),
    supabase
      .from("inventory_balances")
      .select("variant_id, available, damaged, on_hand, opened_at")
      .eq("location_id", locationId),
  ]);
  if (variantsRes.error) throw variantsRes.error;
  if (balancesRes.error) throw balancesRes.error;

  const balances = new Map(balancesRes.data.map((b) => [b.variant_id, b]));
  const rows: InventoryRow[] = variantsRes.data
    .map((v) => {
      const b = balances.get(v.id);
      const product = v.products;
      const status: InventoryStatus = !b ? "uncounted" : b.available === 0 ? "out" : "in_stock";
      return {
        variantId: v.id,
        productId: product.id,
        productName: product.name,
        productStatus: product.status,
        unit: product.unit,
        sku: v.sku,
        finish: v.finish,
        size: v.size,
        variantActive: v.active,
        balance: b ? { available: b.available, damaged: b.damaged, onHand: b.on_hand ?? b.available + b.damaged, openedAt: b.opened_at } : null,
        status,
        canOpen: !b && v.active && product.status !== "archived",
      };
    })
    // Variantes sin conteo de productos archivados o inactivas no aportan nada aquí.
    .filter((r) => r.balance || r.canOpen)
    .sort((a, b) => a.productName.localeCompare(b.productName, "es") || a.sku.localeCompare(b.sku));

  const summary = rows.reduce<InventorySummary>(
    (acc, r) => {
      if (!r.balance) acc.uncounted++;
      else {
        acc.counted++;
        if (r.balance.available === 0) acc.out++;
        acc.available += r.balance.available;
        acc.damaged += r.balance.damaged;
      }
      return acc;
    },
    { counted: 0, uncounted: 0, out: 0, available: 0, damaged: 0 },
  );

  return { rows, summary };
}

export async function getInventoryHistory(locationId: string, variantId?: string, limit = 50): Promise<InventoryHistoryRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("inventory_history", {
    p_location_id: locationId,
    p_variant_id: variantId,
    p_limit: limit,
  });
  if (error) throw error;
  return data ?? [];
}

/** Solo admin. Vacío = inventario conciliado. */
export async function getReconciliation(locationId: string): Promise<ReconciliationRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_inventory_reconciliation", { p_location_id: locationId });
  if (error) throw error;
  return data ?? [];
}
