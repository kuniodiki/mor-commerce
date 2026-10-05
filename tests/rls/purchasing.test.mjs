/**
 * Fase 3B · Proveedores, compras, recepciones y correcciones (Supabase directo).
 * Cubre las 35 pruebas mínimas y las adicionales del Gate 1
 * (docs/PURCHASING-3B-DESIGN.md §14). Numeración: "N." = prueba mínima N.
 *
 * Datos: proveedores, producto, variantes y órdenes propios de esta ejecución.
 * Limpieza por IDs exactos + salvaguarda de datos reales.
 * Uso: npm run test:rls
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { loadDevEnv } from "../../scripts/dev/env.mjs";
import { createInventoryFixture } from "../helpers/inventory-fixture.mjs";
import { createPurchasingFixture } from "../helpers/purchasing-fixture.mjs";
import { createRealDataGuard } from "../helpers/real-data-guard.mjs";

const { url, publishableKey, secretKey } = loadDevEnv({ requireSecret: true, requireTestUsers: true });
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const guard = createRealDataGuard({ url, secretKey });
const anon = createClient(url, publishableKey, opts);

async function signedIn(key) {
  const client = createClient(url, publishableKey, opts);
  const { data, error } = await client.auth.signInWithPassword({
    email: process.env[`MOR_TEST_${key}_EMAIL`],
    password: process.env[`MOR_TEST_${key}_PASSWORD`],
  });
  assert.equal(error, null, error?.message);
  return { client, userId: data.user.id };
}

let A, OP, SE, IN, PZR, XAL;
let inv; // fixture de inventario (producto + variantes)
let pur; // fixture de compras (proveedores + órdenes)
const v = (k) => inv.variants[k];
const S = {}; // proveedores
const O = {}; // órdenes
const R = {}; // recepciones

const COST_KEYS = ["cost", "subtotal", "total", "currency", "unit_cost_minor", "notes"];

async function createOrder(key, { destination = PZR, currency = "MXN", ref = null, supplier = S.main } = {}) {
  const res = await A.client.rpc("admin_purchase_order_create", {
    p_supplier_id: supplier,
    p_destination_id: destination,
    p_currency: currency,
    p_order_date: "2026-10-04",
    p_external_reference: ref,
    p_notes: "Nota interna de compra (privada)",
  });
  assert.equal(res.error, null, res.error?.message);
  O[key] = pur.trackOrder(res.data.id);
  return res.data;
}

const addItem = (order, variant, qty, cost) =>
  A.client.rpc("admin_purchase_order_add_item", { p_order_id: order, p_variant_id: variant, p_quantity: qty, p_unit_cost_minor: cost });

async function items(order) {
  const { data, error } = await A.client
    .from("purchase_order_items")
    .select("id, variant_id, quantity_ordered, quantity_received")
    .eq("purchase_order_id", order);
  assert.equal(error, null, error?.message);
  return Object.fromEntries(data.map((i) => [i.variant_id, i]));
}

const status = async (order) => (await A.client.from("purchase_orders").select("status").eq("id", order).single()).data.status;

async function balance(variant) {
  const { data } = await A.client
    .from("inventory_balances")
    .select("available, damaged")
    .eq("variant_id", variant)
    .eq("location_id", PZR)
    .maybeSingle();
  return data;
}

const receive = (who, order, lines, key = randomUUID(), note = null) =>
  who.client.rpc("purchase_receive", { p_order_id: order, p_lines: lines, p_idempotency_key: key, p_note: note });

const correct = (who, receipt, lines, reason = "Error de captura en prueba", key = randomUUID()) =>
  who.client.rpc("purchase_receipt_correct", { p_receipt_id: receipt, p_lines: lines, p_reason: reason, p_idempotency_key: key });

async function ourReconciliation() {
  const ours = new Set(Object.values(O));
  const p = await A.client.rpc("admin_purchase_reconciliation");
  assert.equal(p.error, null, p.error?.message);
  const variants = new Set(Object.values(inv.variants));
  const i = await A.client.rpc("admin_inventory_reconciliation", { p_location_id: PZR });
  assert.equal(i.error, null, i.error?.message);
  return {
    purchase: p.data.filter((r) => ours.has(r.purchase_order_id)),
    inventory: i.data.filter((r) => variants.has(r.variant_id)),
  };
}

before(async () => {
  await guard.snapshot();
  [A, OP, SE, IN] = await Promise.all(["ADMIN", "OPERATION", "SELLER", "INACTIVE"].map(signedIn));
  const locs = (await A.client.from("locations").select("id, code")).data;
  PZR = locs.find((l) => l.code === "PZR").id;
  XAL = locs.find((l) => l.code === "XAL").id;
  inv = await createInventoryFixture({
    admin: A.client,
    guard,
    prefix: "pur-test",
    variantKeys: ["V1", "V2", "V3", "V4", "V5", "V6", "U", "X"],
  });
  pur = createPurchasingFixture({ guard, tag: inv.tag });
  // Aperturas 0/0 en Poza Rica (producto nuevo sin piezas previas). "U" queda sin contar.
  for (const k of ["V1", "V2", "V3", "V4", "V5", "V6"]) {
    const res = await A.client
      .rpc("inventory_open", {
        p_variant_id: v(k),
        p_location_id: PZR,
        p_available: 0,
        p_damaged: 0,
        p_idempotency_key: randomUUID(),
      })
      .then(inv.track);
    assert.equal(res.error, null, res.error?.message);
  }
});

after(async () => {
  await pur?.cleanup();
  await inv?.cleanup([PZR, XAL]);
  await guard.verify();
});

describe("Proveedores", () => {
  test("1. admin crea proveedor (tienda concreta con origen aliexpress)", async () => {
    const { data, error } = await A.client
      .from("suppliers")
      .insert({ name: `${pur.supplierPrefix} YHPUP`, kind: "aliexpress", url: "https://example.test/store" })
      .select("id, created_by, active")
      .single();
    assert.equal(error, null, error?.message);
    assert.equal(data.created_by, A.userId);
    assert.equal(data.active, true);
    S.main = pur.trackSupplier(data.id);
    const other = await A.client.from("suppliers").insert({ name: `${pur.supplierPrefix} Otra tienda`, kind: "aliexpress" }).select("id").single();
    assert.equal(other.error, null);
    S.other = pur.trackSupplier(other.data.id);
  });

  test("nombre de proveedor único sin distinguir mayúsculas", async () => {
    const dup = await A.client.from("suppliers").insert({ name: `${pur.supplierPrefix} yhpup`.toUpperCase() });
    assert.equal(dup.error?.code, "23505");
  });

  test("2. operation no crea proveedor", async () => {
    const res = await OP.client.from("suppliers").insert({ name: `${pur.supplierPrefix} ataque op`, created_by: OP.userId });
    assert.ok(res.error);
  });

  test("3. seller no crea proveedor", async () => {
    const res = await SE.client.from("suppliers").insert({ name: `${pur.supplierPrefix} ataque se`, created_by: SE.userId });
    assert.ok(res.error);
  });

  test("operation y seller no leen proveedores", async () => {
    for (const who of [OP, SE]) {
      const res = await who.client.from("suppliers").select("id").eq("id", S.main);
      assert.ok(res.error || res.data.length === 0);
    }
  });
});

describe("Órdenes de compra (admin)", () => {
  test("4. admin crea compra draft con folio", async () => {
    const data = await createOrder("A", { ref: `AE-${inv.tag}` });
    assert.match(data.folio, /^OC-\d{6}$/);
    assert.equal(await status(O.A), "draft");
  });

  test("5. compra con dos SKU calcula cantidades y subtotal en la base", async () => {
    assert.equal((await addItem(O.A, v("V1"), 10, 12345)).error, null);
    assert.equal((await addItem(O.A, v("V2"), 5, 0)).error, null); // costo conocido = 0 (muestra)
    const detail = await A.client.rpc("admin_purchase_order_detail", { p_order_id: O.A });
    assert.equal(detail.error, null, detail.error?.message);
    assert.equal(Number(detail.data.subtotal_minor), 123450);
    const list = await A.client.rpc("admin_purchase_orders", { p_search: `AE-${inv.tag}` });
    const row = list.data.find((r) => r.id === O.A);
    assert.equal(row.line_count, 2);
    assert.equal(row.units_ordered, 15);
    assert.equal(Number(row.subtotal_minor), 123450);
    assert.equal(row.lines_without_cost, 0);
  });

  test("SKU repetido en la misma orden se rechaza", async () => {
    const res = await addItem(O.A, v("V1"), 1, 100);
    assert.equal(res.error?.code, "23505");
  });

  test("costo no capturado ≠ 0: confirmar exige costo en todas las líneas", async () => {
    await createOrder("C");
    const add = await addItem(O.C, v("V3"), 4, null);
    assert.equal(add.error, null);
    const confirm = await A.client.rpc("admin_purchase_order_confirm", { p_order_id: O.C });
    assert.equal(confirm.error?.code, "22023");
    const item = (await items(O.C))[v("V3")];
    assert.equal((await A.client.rpc("admin_purchase_order_update_item", { p_item_id: item.id, p_quantity: 4, p_unit_cost_minor: 0 })).error, null);
    assert.equal((await A.client.rpc("admin_purchase_order_confirm", { p_order_id: O.C })).error, null);
  });

  test("6. operation no puede leer costos", async () => {
    assert.equal((await OP.client.rpc("admin_purchase_order_detail", { p_order_id: O.A })).error?.code, "42501");
    assert.equal((await OP.client.rpc("admin_purchase_orders")).error?.code, "42501");
    assert.ok((await OP.client.schema("private").from("purchase_order_item_costs").select("*")).error);
    const direct = await OP.client.from("purchase_order_items").select("*").eq("purchase_order_id", O.A);
    assert.ok(direct.error || direct.data.length === 0);
    const orders = await OP.client.from("purchase_orders").select("*").eq("id", O.A);
    assert.ok(orders.error || orders.data.length === 0);
  });

  test("7. seller no puede leer compras", async () => {
    for (const table of ["purchase_orders", "purchase_order_items", "purchase_receipts"]) {
      const res = await SE.client.from(table).select("id").limit(5);
      assert.ok(res.error || res.data.length === 0, table);
    }
    assert.equal((await SE.client.rpc("admin_purchase_orders")).error?.code, "42501");
  });

  test("9. no se recibe una orden draft", async () => {
    const it = (await items(O.A))[v("V1")];
    const res = await receive(A, O.A, [{ item_id: it.id, available: 1 }]);
    assert.equal(res.error?.code, "22023");
  });

  test("8. admin confirma draft → ordered (registra quién y cuándo)", async () => {
    const res = await A.client.rpc("admin_purchase_order_confirm", { p_order_id: O.A });
    assert.equal(res.error, null, res.error?.message);
    const o = (await A.client.from("purchase_orders").select("status, ordered_by, ordered_at").eq("id", O.A).single()).data;
    assert.equal(o.status, "ordered");
    assert.equal(o.ordered_by, A.userId);
    assert.ok(o.ordered_at);
  });

  test("orden confirmada: no se editan líneas ni costos", async () => {
    const it = (await items(O.A))[v("V1")];
    assert.equal((await A.client.rpc("admin_purchase_order_update_item", { p_item_id: it.id, p_quantity: 99, p_unit_cost_minor: 1 })).error?.code, "22023");
    assert.equal((await addItem(O.A, v("V4"), 1, 1)).error?.code, "22023");
    assert.equal((await A.client.rpc("admin_purchase_order_remove_item", { p_item_id: it.id })).error?.code, "22023");
  });
});

describe("Recepción: vista de operation sin costos", () => {
  test("10 y 35. operation PZR consulta mercancía pendiente sanitizada (proveedor y referencia, sin costos)", async () => {
    const orders = await OP.client.rpc("receiving_orders", { p_location_id: PZR });
    assert.equal(orders.error, null, orders.error?.message);
    const row = orders.data.find((r) => r.id === O.A);
    assert.ok(row, "la orden confirmada aparece");
    assert.equal(row.supplier_name, `${pur.supplierPrefix} YHPUP`);
    assert.equal(row.external_reference, `AE-${inv.tag}`);
    assert.equal(row.units_pending, 15);
    for (const key of Object.keys(row)) assert.ok(!COST_KEYS.some((c) => key.includes(c)), `campo ${key}`);

    const lines = await OP.client.rpc("receiving_order_lines", { p_order_id: O.A });
    assert.equal(lines.error, null, lines.error?.message);
    assert.equal(lines.data.length, 2);
    for (const l of lines.data) {
      for (const key of Object.keys(l)) assert.ok(!COST_KEYS.some((c) => key.includes(c)), `campo ${key}`);
      assert.equal(l.counted, true);
    }
    assert.ok(!JSON.stringify(lines.data).includes("12345") && !JSON.stringify(orders.data).includes("Nota interna"));
  });

  test("11. operation no recibe en Xalapa sin asignación", async () => {
    await createOrder("X", { destination: XAL });
    assert.equal((await addItem(O.X, v("X"), 2, 100)).error, null);
    assert.equal((await A.client.rpc("admin_purchase_order_confirm", { p_order_id: O.X })).error, null);
    const it = (await items(O.X))[v("X")];
    assert.equal((await receive(OP, O.X, [{ item_id: it.id, available: 1 }])).error?.code, "42501");
    assert.equal((await OP.client.rpc("receiving_orders", { p_location_id: XAL })).error?.code, "42501");
    assert.equal((await OP.client.rpc("receiving_order_lines", { p_order_id: O.X })).error?.code, "42501");
  });

  test("12. variante Sin contar bloquea la recepción (mensaje claro)", async () => {
    await createOrder("U");
    assert.equal((await addItem(O.U, v("U"), 3, 500)).error, null);
    assert.equal((await A.client.rpc("admin_purchase_order_confirm", { p_order_id: O.U })).error, null);
    const lines = await OP.client.rpc("receiving_order_lines", { p_order_id: O.U });
    assert.equal(lines.data[0].counted, false);
    const it = (await items(O.U))[v("U")];
    const res = await receive(OP, O.U, [{ item_id: it.id, available: 3 }]);
    assert.equal(res.error?.code, "P0002");
    assert.match(res.error.message, /registra el inventario inicial/);
    assert.equal((await items(O.U))[v("U")].quantity_received, 0);
  });
});

describe("Recepción parcial e inventario", () => {
  test("16. recibir más de lo pendiente rechaza TODA la recepción (incluida la línea válida)", async () => {
    const it = await items(O.A);
    const res = await receive(OP, O.A, [
      { item_id: it[v("V1")].id, available: 11 },
      { item_id: it[v("V2")].id, available: 1 },
    ]);
    assert.equal(res.error?.code, "23514");
    const after = await items(O.A);
    assert.equal(after[v("V1")].quantity_received, 0);
    assert.equal(after[v("V2")].quantity_received, 0);
    assert.deepEqual(await balance(v("V2")), { available: 0, damaged: 0 });
  });

  test("13 y 14. con apertura 0: pedido 10, recepción 6 → recibido 6, pendiente 4, parcial", async () => {
    const it = (await items(O.A))[v("V1")];
    R.firstKey = randomUUID();
    const res = await receive(OP, O.A, [{ item_id: it.id, available: 6 }], R.firstKey, "Primera caja");
    assert.equal(res.error, null, res.error?.message);
    R.first = res.data.receipt_id;
    assert.match(res.data.folio, /^RC-\d{6}$/);
    assert.equal(res.data.status, "partially_received");
    const line = res.data.lines[0];
    assert.equal(line.quantity_received, 6);
    assert.equal(line.quantity_pending, 4);
    assert.equal(await status(O.A), "partially_received");
  });

  test("17. la recepción incrementa inventory_balances.available", async () => {
    assert.deepEqual(await balance(v("V1")), { available: 6, damaged: 0 });
  });

  test("18. la recepción crea un movimiento purchase_receipt vinculado", async () => {
    const ri = (await A.client.from("purchase_receipt_items").select("inventory_operation_id, quantity_available").eq("purchase_receipt_id", R.first).single()).data;
    const op = (await A.client.from("inventory_operations").select("kind, reason, reference, note").eq("id", ri.inventory_operation_id).single()).data;
    assert.equal(op.kind, "purchase_receipt");
    assert.equal(op.reason, "purchase_receipt");
    assert.match(op.reference, /^RC-\d{6} · OC-\d{6}$/);
    assert.equal(op.note, "Primera caja");
    const movs = (await A.client.from("inventory_movements").select("movement_type, bucket, delta").eq("operation_id", ri.inventory_operation_id)).data;
    assert.deepEqual(movs, [{ movement_type: "purchase_receipt", bucket: "available", delta: 6 }]);
  });

  test("20. misma clave + mismo payload no duplica", async () => {
    const it = (await items(O.A))[v("V1")];
    const res = await receive(OP, O.A, [{ item_id: it.id, available: 6 }], R.firstKey, "Primera caja");
    assert.equal(res.error, null, res.error?.message);
    assert.equal(res.data.replayed, true);
    assert.equal(res.data.receipt_id, R.first);
    assert.equal((await items(O.A))[v("V1")].quantity_received, 6);
    assert.deepEqual(await balance(v("V1")), { available: 6, damaged: 0 });
  });

  test("21. misma clave + payload diferente se rechaza", async () => {
    const it = (await items(O.A))[v("V1")];
    const res = await receive(OP, O.A, [{ item_id: it.id, available: 2 }], R.firstKey, "Primera caja");
    assert.equal(res.error?.code, "22023");
  });

  test("líneas repetidas, ajenas o vacías se rechazan", async () => {
    const it = await items(O.A);
    const other = (await items(O.C))[v("V3")];
    assert.equal((await receive(OP, O.A, [{ item_id: it[v("V1")].id, available: 1 }, { item_id: it[v("V1")].id, available: 1 }])).error?.code, "22023");
    assert.equal((await receive(OP, O.A, [{ item_id: other.id, available: 1 }])).error?.code, "22023");
    assert.equal((await receive(OP, O.A, [])).error?.code, "22023");
    assert.equal((await receive(OP, O.A, [{ item_id: it[v("V1")].id, available: 0, damaged: 0 }])).error?.code, "22023");
  });

  test("15. segunda recepción completa → recibido 10, pendiente 0, received", async () => {
    const it = await items(O.A);
    const res = await receive(A, O.A, [
      { item_id: it[v("V1")].id, available: 4 },
      { item_id: it[v("V2")].id, available: 5 },
    ]);
    assert.equal(res.error, null, res.error?.message);
    assert.equal(res.data.status, "received");
    const after = await items(O.A);
    assert.equal(after[v("V1")].quantity_received, 10);
    assert.equal(after[v("V1")].quantity_ordered - after[v("V1")].quantity_received, 0);
    assert.equal(await status(O.A), "received");
    assert.deepEqual(await balance(v("V1")), { available: 10, damaged: 0 });
  });

  test("una orden recibida no admite más recepciones", async () => {
    const it = (await items(O.A))[v("V1")];
    assert.equal((await receive(A, O.A, [{ item_id: it.id, available: 1 }])).error?.code, "22023");
  });

  test("19. ledger, balances y compras siguen conciliando", async () => {
    const rec = await ourReconciliation();
    assert.deepEqual(rec.purchase, []);
    assert.deepEqual(rec.inventory, []);
  });
});

describe("Disponible y dañado en el acto de recepción", () => {
  test("pedido 10 → 8 buenas + 2 dañadas: recibido 10, balance 8/2, received", async () => {
    await createOrder("E", { currency: "USD" });
    assert.equal((await addItem(O.E, v("V5"), 10, 250)).error, null);
    assert.equal((await A.client.rpc("admin_purchase_order_confirm", { p_order_id: O.E })).error, null);
    const it = (await items(O.E))[v("V5")];
    const res = await receive(OP, O.E, [{ item_id: it.id, available: 8, damaged: 2 }]);
    assert.equal(res.error, null, res.error?.message);
    R.damaged = res.data.receipt_id;
    assert.equal(res.data.status, "received");
    assert.equal((await items(O.E))[v("V5")].quantity_received, 10);
    assert.deepEqual(await balance(v("V5")), { available: 8, damaged: 2 });
    const ri = (await A.client.from("purchase_receipt_items").select("id, inventory_operation_id").eq("purchase_receipt_id", R.damaged).single()).data;
    R.damagedItem = ri.id;
    const movs = (await A.client.from("inventory_movements").select("bucket, delta").eq("operation_id", ri.inventory_operation_id).order("bucket")).data;
    assert.deepEqual(movs, [{ bucket: "available", delta: 8 }, { bucket: "damaged", delta: 2 }]);
  });

  test("operation no puede reclasificar después de la recepción (reglas de 3A)", async () => {
    const res = await OP.client.rpc("inventory_reclassify", {
      p_variant_id: v("V5"),
      p_location_id: PZR,
      p_from_bucket: "damaged",
      p_to_bucket: "available",
      p_quantity: 1,
      p_reason: "recovered",
      p_idempotency_key: randomUUID(),
    });
    assert.equal(res.error?.code, "42501");
  });
});

describe("Corrección de recepción (solo admin)", () => {
  test("operation no puede corregir", async () => {
    assert.equal((await correct(OP, R.damaged, [{ receipt_item_id: R.damagedItem, available: 1 }])).error?.code, "42501");
  });

  test("motivo obligatorio", async () => {
    assert.equal((await correct(A, R.damaged, [{ receipt_item_id: R.damagedItem, available: 1 }], "  ")).error?.code, "22023");
  });

  test("reverso de available: recalcula pendiente y received → partially_received", async () => {
    R.corrKey = randomUUID();
    const res = await correct(A, R.damaged, [{ receipt_item_id: R.damagedItem, available: 2 }], "Se capturaron 2 de más", R.corrKey);
    assert.equal(res.error, null, res.error?.message);
    assert.match(res.data.folio, /^CR-\d{6}$/);
    assert.equal(res.data.status, "partially_received");
    assert.deepEqual(await balance(v("V5")), { available: 6, damaged: 2 });
    const it = (await items(O.E))[v("V5")];
    assert.equal(it.quantity_received, 8);
    assert.equal(it.quantity_ordered - it.quantity_received, 2);
    assert.equal(await status(O.E), "partially_received");
  });

  test("corrección idempotente (misma clave no duplica)", async () => {
    const res = await correct(A, R.damaged, [{ receipt_item_id: R.damagedItem, available: 2 }], "Se capturaron 2 de más", R.corrKey);
    assert.equal(res.data.replayed, true);
    assert.deepEqual(await balance(v("V5")), { available: 6, damaged: 2 });
  });

  test("reverso de damaged", async () => {
    const res = await correct(A, R.damaged, [{ receipt_item_id: R.damagedItem, damaged: 1 }]);
    assert.equal(res.error, null, res.error?.message);
    assert.deepEqual(await balance(v("V5")), { available: 6, damaged: 1 });
    assert.equal((await items(O.E))[v("V5")].quantity_received, 7);
  });

  test("el reverso no excede el neto original por bucket", async () => {
    // Dañado: recibido 2, corregido 1 → queda 1.
    assert.equal((await correct(A, R.damaged, [{ receipt_item_id: R.damagedItem, damaged: 2 }])).error?.code, "23514");
    // Disponible: recibido 8, corregido 2 → quedan 6.
    assert.equal((await correct(A, R.damaged, [{ receipt_item_id: R.damagedItem, available: 7 }])).error?.code, "23514");
  });

  test("el reverso no puede producir inventario negativo", async () => {
    // El admin vende/ajusta: disponible baja a 1 (ajuste 3A).
    const adj = await A.client.rpc("inventory_adjust", {
      p_variant_id: v("V5"), p_location_id: PZR, p_bucket: "available", p_delta: -5, p_reason: "missing",
      p_idempotency_key: randomUUID(), p_note: "Prueba",
    }).then(inv.track);
    assert.equal(adj.error, null, adj.error?.message);
    const res = await correct(A, R.damaged, [{ receipt_item_id: R.damagedItem, available: 3 }]);
    assert.equal(res.error?.code, "23514");
    assert.deepEqual(await balance(v("V5")), { available: 1, damaged: 1 });
  });

  test("la recepción original permanece intacta y la corrección queda vinculada", async () => {
    const ri = (await A.client.from("purchase_receipt_items").select("quantity_available, quantity_damaged").eq("id", R.damagedItem).single()).data;
    assert.deepEqual(ri, { quantity_available: 8, quantity_damaged: 2 });
    const corr = (await A.client.from("purchase_receipt_corrections").select("id, purchase_receipt_id, reason").eq("purchase_receipt_id", R.damaged)).data;
    assert.equal(corr.length, 2);
    const ci = (await A.client.from("purchase_receipt_correction_items").select("purchase_receipt_item_id, inventory_operation_id").in("correction_id", corr.map((c) => c.id))).data;
    assert.ok(ci.every((c) => c.purchase_receipt_item_id === R.damagedItem));
    const op = (await A.client.from("inventory_operations").select("kind, reason").eq("id", ci[0].inventory_operation_id).single()).data;
    assert.deepEqual(op, { kind: "purchase_receipt_correction", reason: "receipt_correction" });
    const hist = await OP.client.rpc("receipt_history", { p_location_id: PZR, p_order_id: O.E });
    assert.equal(hist.error, null);
    assert.equal(hist.data[0].quantity_available, 8);
    assert.equal(hist.data[0].corrected_available, 2);
    assert.equal(hist.data[0].corrected_damaged, 1);
  });

  test("conciliación de compra considera recepciones menos correcciones", async () => {
    const rec = await ourReconciliation();
    assert.deepEqual(rec.purchase, []);
    assert.deepEqual(rec.inventory, []);
  });
});

describe("Concurrencia", () => {
  test("22. dos recepciones simultáneas no sobre-reciben (pendiente 4, dos de 3)", async () => {
    const it = (await items(O.C))[v("V3")];
    const results = await Promise.all([receive(OP, O.C, [{ item_id: it.id, available: 3 }]), receive(A, O.C, [{ item_id: it.id, available: 3 }])]);
    const ok = results.filter((r) => !r.error);
    assert.equal(ok.length, 1);
    assert.equal(results.find((r) => r.error).error.code, "23514");
    assert.equal((await items(O.C))[v("V3")].quantity_received, 3);
    assert.deepEqual(await balance(v("V3")), { available: 3, damaged: 0 });
  });

  test("reintentos simultáneos con la misma clave: una sola recepción", async () => {
    const it = (await items(O.C))[v("V3")];
    const key = randomUUID();
    const results = await Promise.all(Array.from({ length: 5 }, () => receive(OP, O.C, [{ item_id: it.id, available: 1 }], key)));
    assert.ok(results.every((r) => !r.error), results.map((r) => r.error?.message).join(" | "));
    assert.equal(results.filter((r) => r.data.replayed === false).length, 1);
    assert.equal((await items(O.C))[v("V3")].quantity_received, 4);
    assert.equal(await status(O.C), "received");
  });
});

describe("Permisos y escrituras directas", () => {
  test("23 y 24. operation no altera cantidades ni costos", async () => {
    const it = (await items(O.C))[v("V3")];
    assert.equal((await OP.client.rpc("admin_purchase_order_update_item", { p_item_id: it.id, p_quantity: 50, p_unit_cost_minor: 1 })).error?.code, "42501");
    const upd = await OP.client.from("purchase_order_items").update({ quantity_ordered: 50 }).eq("id", it.id).select("id");
    assert.ok(upd.error || upd.data.length === 0);
    const cost = await OP.client.schema("private").from("purchase_order_item_costs").update({ unit_cost_minor: 1 }).eq("purchase_order_item_id", it.id);
    assert.ok(cost.error);
    assert.equal((await OP.client.rpc("admin_purchase_order_cancel", { p_order_id: O.C, p_reason: "ataque" })).error?.code, "42501");
    assert.equal((await OP.client.rpc("admin_purchase_order_create", {
      p_supplier_id: S.main, p_destination_id: PZR, p_currency: "MXN", p_order_date: "2026-10-04",
    })).error?.code, "42501");
    assert.equal((await items(O.C))[v("V3")].quantity_ordered, 4);
  });

  test("25. escritura directa a balances rechazada", async () => {
    for (const who of [A, OP]) {
      const upd = await who.client.from("inventory_balances").update({ available: 999 }).eq("variant_id", v("V1")).select("variant_id");
      assert.ok(upd.error || upd.data.length === 0);
    }
    assert.deepEqual(await balance(v("V1")), { available: 10, damaged: 0 });
  });

  test("26. escritura directa a movimientos rechazada", async () => {
    const ri = (await A.client.from("purchase_receipt_items").select("inventory_operation_id").eq("purchase_receipt_id", R.first).single()).data;
    for (const who of [A, OP]) {
      const ins = await who.client.from("inventory_movements").insert({
        operation_id: ri.inventory_operation_id, variant_id: v("V1"), location_id: PZR, movement_type: "purchase_receipt",
        bucket: "available", delta: 100, reason: "purchase_receipt", idempotency_key: randomUUID(), created_by: who.userId,
      });
      assert.ok(ins.error);
    }
  });

  test("27. una recepción confirmada no se edita ni se borra (ni con la clave de servidor)", async () => {
    for (const who of [A, OP]) {
      const upd = await who.client.from("purchase_receipts").update({ note: "x" }).eq("id", R.first).select("id");
      assert.ok(upd.error || upd.data.length === 0);
      const del = await who.client.from("purchase_receipts").delete().eq("id", R.first).select("id");
      assert.ok(del.error || del.data.length === 0);
      const delItem = await who.client.from("purchase_receipt_items").delete().eq("purchase_receipt_id", R.first).select("id");
      assert.ok(delItem.error || delItem.data.length === 0);
    }
    assert.equal((await guard.service.from("purchase_receipts").update({ note: "x" }).eq("id", R.first)).error?.code, "42501");
    assert.equal((await guard.service.from("purchase_receipt_items").update({ quantity_available: 99 }).eq("purchase_receipt_id", R.first)).error?.code, "42501");
    const r = (await A.client.from("purchase_receipts").select("note, received_by").eq("id", R.first).single()).data;
    assert.deepEqual(r, { note: "Primera caja", received_by: OP.userId });
  });

  test("28. orden sin recepciones se cancela con motivo (también un borrador)", async () => {
    await createOrder("D", { ref: `AE2-${inv.tag}` });
    assert.equal((await A.client.rpc("admin_purchase_order_cancel", { p_order_id: O.D, p_reason: "" })).error?.code, "22023");
    const res = await A.client.rpc("admin_purchase_order_cancel", { p_order_id: O.D, p_reason: "Pedido duplicado" });
    assert.equal(res.error, null, res.error?.message);
    const o = (await A.client.from("purchase_orders").select("status, cancelled_by, cancel_reason").eq("id", O.D).single()).data;
    assert.deepEqual(o, { status: "cancelled", cancelled_by: A.userId, cancel_reason: "Pedido duplicado" });
  });

  test("referencia externa sigue única para el proveedor aunque la orden esté cancelada", async () => {
    const dup = await A.client.rpc("admin_purchase_order_create", {
      p_supplier_id: S.main, p_destination_id: PZR, p_currency: "MXN", p_order_date: "2026-10-04",
      p_external_reference: ` ae2-${inv.tag.toLowerCase()} `,
    });
    assert.equal(dup.error?.code, "23505");
    const otherSupplier = await A.client.rpc("admin_purchase_order_create", {
      p_supplier_id: S.other, p_destination_id: PZR, p_currency: "MXN", p_order_date: "2026-10-04",
      p_external_reference: `AE2-${inv.tag}`,
    });
    assert.equal(otherSupplier.error, null, "la misma referencia en otro proveedor es otro pedido");
    O.otherSupplier = pur.trackOrder(otherSupplier.data.id);
  });

  test("29. orden con recepciones no puede cancelarse", async () => {
    assert.equal((await A.client.rpc("admin_purchase_order_cancel", { p_order_id: O.A, p_reason: "Intento" })).error?.code, "22023");
    assert.equal((await A.client.rpc("admin_purchase_order_cancel", { p_order_id: O.E, p_reason: "Intento" })).error?.code, "22023");
  });

  test("30. orden parcial se cierra por admin con motivo; después no recibe", async () => {
    await createOrder("F");
    assert.equal((await addItem(O.F, v("V4"), 5, 900)).error, null);
    assert.equal((await A.client.rpc("admin_purchase_order_confirm", { p_order_id: O.F })).error, null);
    const it = (await items(O.F))[v("V4")];
    assert.equal((await receive(OP, O.F, [{ item_id: it.id, available: 2 }])).error, null);
    assert.equal((await A.client.rpc("admin_purchase_order_close", { p_order_id: O.F, p_reason: "" })).error?.code, "22023");
    assert.equal((await OP.client.rpc("admin_purchase_order_close", { p_order_id: O.F, p_reason: "No llegará" })).error?.code, "42501");
    assert.equal((await A.client.rpc("admin_purchase_order_close", { p_order_id: O.F, p_reason: "El proveedor no enviará el resto" })).error, null);
    assert.equal(await status(O.F), "closed");
    assert.equal((await receive(OP, O.F, [{ item_id: it.id, available: 1 }])).error?.code, "22023");
  });

  test("variante desactivada después del pedido: se recibe si tiene apertura", async () => {
    await createOrder("G");
    assert.equal((await addItem(O.G, v("V6"), 2, 100)).error, null);
    assert.equal((await A.client.rpc("admin_purchase_order_confirm", { p_order_id: O.G })).error, null);
    assert.equal((await A.client.from("product_variants").update({ active: false }).eq("id", v("V6"))).error, null);
    const it = (await items(O.G))[v("V6")];
    const res = await receive(OP, O.G, [{ item_id: it.id, available: 2 }]);
    assert.equal(res.error, null, res.error?.message);
    assert.deepEqual(await balance(v("V6")), { available: 2, damaged: 0 });
  });

  test("31. proveedor con compras no se elimina; se desactiva", async () => {
    const del = await A.client.from("suppliers").delete().eq("id", S.main).select("id");
    assert.ok(del.error || del.data.length === 0);
    assert.ok((await A.client.from("suppliers").select("id").eq("id", S.main).single()).data);
    const off = await A.client.from("suppliers").update({ active: false }).eq("id", S.main).select("active").single();
    assert.equal(off.data.active, false);
    // Con el proveedor inactivo no se crean órdenes nuevas.
    const res = await A.client.rpc("admin_purchase_order_create", {
      p_supplier_id: S.main, p_destination_id: PZR, p_currency: "MXN", p_order_date: "2026-10-04",
    });
    assert.equal(res.error?.code, "22023");
  });

  test("32. inactivo no puede recibir ni consultar", async () => {
    const it = (await items(O.X))[v("X")];
    assert.equal((await receive(IN, O.X, [{ item_id: it.id, available: 1 }])).error?.code, "42501");
    assert.equal((await IN.client.rpc("receiving_orders", { p_location_id: PZR })).error?.code, "42501");
  });

  test("seller no recibe ni consulta recepciones", async () => {
    const it = (await items(O.X))[v("X")];
    assert.equal((await receive(SE, O.X, [{ item_id: it.id, available: 1 }])).error?.code, "42501");
    assert.equal((await SE.client.rpc("receipt_history", { p_location_id: PZR })).error?.code, "42501");
  });

  test("33. anónimo no ve información interna", async () => {
    for (const table of ["suppliers", "purchase_orders", "purchase_order_items", "purchase_receipts", "purchase_receipt_items", "purchase_receipt_corrections"]) {
      const res = await anon.from(table).select("*").limit(1);
      assert.ok(res.error || res.data.length === 0, table);
    }
    for (const [fn, args] of [
      ["receiving_orders", { p_location_id: PZR }],
      ["admin_purchase_orders", {}],
      ["receipt_history", { p_location_id: PZR }],
      ["purchase_receive", { p_order_id: O.X, p_lines: [], p_idempotency_key: randomUUID() }],
    ]) {
      assert.ok((await anon.rpc(fn, args)).error, fn);
    }
  });

  test("34. la lectura pública de catálogo no expone costo de compra", async () => {
    const res = await anon.from("product_variants").select("*").eq("id", v("V1"));
    const text = JSON.stringify(res.data ?? []);
    assert.ok(!text.includes("12345") && !/cost/i.test(text));
  });

  test("conciliación final de compras e inventario", async () => {
    const rec = await ourReconciliation();
    assert.deepEqual(rec.purchase, []);
    assert.deepEqual(rec.inventory, []);
    const all = await A.client.rpc("admin_inventory_reconciliation");
    assert.deepEqual(all.data, [], "todo el inventario (incluido lo real) concilia");
  });
});
