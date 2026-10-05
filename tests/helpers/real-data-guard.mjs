/**
 * Salvaguarda de datos existentes para las suites que escriben en la base
 * compartida de desarrollo (la misma que usa Netlify).
 *
 * - snapshot(): antes de la suite, registra los IDs de TODO lo que ya existía
 *   (productos, variantes, imágenes, archivos del bucket de catálogo, cuentas
 *   Auth y documentos/saldos de inventario). Solo lectura.
 * - verify(): después de la limpieza, comprueba que cada uno sigue presente.
 *
 * Nunca imprime correos ni datos personales: solo cuenta y compara IDs.
 * Las suites se ejecutan en serie (--test-concurrency=1) para que la foto de
 * una suite no incluya los datos temporales de otra.
 */
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const BUCKET = "product-images";

export function createRealDataGuard({ url, secretKey }) {
  assert.ok(secretKey, "La salvaguarda necesita SUPABASE_SECRET_KEY (server-only).");
  const service = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  let before = null;

  async function ids(table, column = "id") {
    const { data, error } = await service.from(table).select(column);
    assert.equal(error, null, `${table}: ${error?.message}`);
    return new Set(data.map((r) => (Array.isArray(column) ? r : r[column])));
  }

  async function balanceKeys() {
    const { data, error } = await service.from("inventory_balances").select("variant_id, location_id");
    assert.equal(error, null, error?.message);
    return new Set(data.map((r) => `${r.variant_id}:${r.location_id}`));
  }

  async function storagePaths() {
    const paths = new Set();
    const { data: roots, error } = await service.storage.from(BUCKET).list("", { limit: 1000 });
    assert.equal(error, null, error?.message);
    for (const entry of roots) {
      if (entry.id) {
        paths.add(entry.name);
        continue;
      }
      const { data: files, error: e2 } = await service.storage.from(BUCKET).list(entry.name, { limit: 1000 });
      assert.equal(e2, null, e2?.message);
      for (const f of files) paths.add(`${entry.name}/${f.name}`);
    }
    return paths;
  }

  async function userIds() {
    const out = new Set();
    for (let page = 1; ; page++) {
      const { data, error } = await service.auth.admin.listUsers({ page, perPage: 200 });
      assert.equal(error, null, error?.message);
      data.users.forEach((u) => out.add(u.id));
      if (data.users.length < 200) break;
    }
    return out;
  }

  async function capture() {
    const [products, variants, images, files, users, operations, movements, balances] = await Promise.all([
      ids("products"),
      ids("product_variants"),
      ids("product_images"),
      storagePaths(),
      userIds(),
      ids("inventory_operations"),
      ids("inventory_movements"),
      balanceKeys(),
    ]);
    // Fase 3B: proveedores y documentos de compra existentes.
    const [suppliers, purchaseOrders, purchaseItems, receipts, receiptItems, corrections, correctionItems] = await Promise.all([
      ids("suppliers"),
      ids("purchase_orders"),
      ids("purchase_order_items"),
      ids("purchase_receipts"),
      ids("purchase_receipt_items"),
      ids("purchase_receipt_corrections"),
      ids("purchase_receipt_correction_items"),
    ]);
    return {
      products, variants, images, files, users, operations, movements, balances,
      suppliers, purchaseOrders, purchaseItems, receipts, receiptItems, corrections, correctionItems,
    };
  }

  return {
    service,
    async snapshot() {
      before = await capture();
    },
    async verify() {
      assert.ok(before, "snapshot() no se ejecutó");
      const after = await capture();
      for (const [kind, set] of Object.entries(before)) {
        const missing = [...set].filter((id) => !after[kind].has(id));
        assert.equal(missing.length, 0, `Datos existentes antes de la suite desaparecieron (${kind}: ${missing.length})`);
      }
    },
    /** IDs que ya existían al empezar: la limpieza jamás debe tocarlos. */
    existed(kind, id) {
      return Boolean(before?.[kind]?.has(id));
    },
  };
}
