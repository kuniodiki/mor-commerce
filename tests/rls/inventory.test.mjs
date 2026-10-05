/**
 * Fase 3A · Inventario inicial y movimientos (llamadas DIRECTAS a Supabase).
 * Cubre las 21 pruebas mínimas de docs/SESSION-HANDOFF.md §2 y más.
 *
 * Datos: un producto borrador propio de esta ejecución (slug y SKU con una
 * etiqueta aleatoria). La limpieza borra SOLO los IDs exactos creados aquí,
 * después de comprobar que pertenecen a esta ejecución; todo lo que existía
 * antes se verifica al final con la salvaguarda de datos reales.
 *
 * Uso: npm run test:rls
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { loadDevEnv } from "../../scripts/dev/env.mjs";
import { createInventoryFixture } from "../helpers/inventory-fixture.mjs";
import { createRealDataGuard } from "../helpers/real-data-guard.mjs";

const { url, publishableKey, secretKey } = loadDevEnv({ requireSecret: true, requireTestUsers: true });
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const guard = createRealDataGuard({ url, secretKey });

async function signedIn(key) {
  const client = createClient(url, publishableKey, opts);
  const { data, error } = await client.auth.signInWithPassword({
    email: process.env[`MOR_TEST_${key}_EMAIL`],
    password: process.env[`MOR_TEST_${key}_PASSWORD`],
  });
  assert.equal(error, null, error?.message);
  return { client, userId: data.user.id };
}

const anon = createClient(url, publishableKey, opts);
let A, OP, SE, IN;
let PZR, XAL;
let fx; // fixture de esta ejecución (IDs exactos)
let keyA;
const v = (k) => fx.variants[k];
const track = (res) => fx.track(res);

const open = (who, variant, location, available, damaged, key = randomUUID(), note = null) =>
  who.client
    .rpc("inventory_open", {
      p_variant_id: variant,
      p_location_id: location,
      p_available: available,
      p_damaged: damaged,
      p_idempotency_key: key,
      p_note: note,
    })
    .then(track);

const adjust = (who, variant, delta, reason, { bucket = "available", key = randomUUID(), note = "Prueba" } = {}) =>
  who.client
    .rpc("inventory_adjust", {
      p_variant_id: variant,
      p_location_id: PZR,
      p_bucket: bucket,
      p_delta: delta,
      p_reason: reason,
      p_idempotency_key: key,
      p_note: note,
    })
    .then(track);

const reclassify = (who, variant, from, to, quantity, reason, key = randomUUID()) =>
  who.client
    .rpc("inventory_reclassify", {
      p_variant_id: variant,
      p_location_id: PZR,
      p_from_bucket: from,
      p_to_bucket: to,
      p_quantity: quantity,
      p_reason: reason,
      p_idempotency_key: key,
      p_note: "Prueba",
    })
    .then(track);

async function balance(variant, location = PZR) {
  const { data, error } = await A.client
    .from("inventory_balances")
    .select("available, reserved, in_transit, damaged, on_hand")
    .eq("variant_id", variant)
    .eq("location_id", location)
    .maybeSingle();
  assert.equal(error, null, error?.message);
  return data;
}

before(async () => {
  await guard.snapshot();
  [A, OP, SE, IN] = await Promise.all(["ADMIN", "OPERATION", "SELLER", "INACTIVE"].map(signedIn));
  const locs = (await A.client.from("locations").select("id, code")).data;
  PZR = locs.find((l) => l.code === "PZR").id;
  XAL = locs.find((l) => l.code === "XAL").id;
  fx = await createInventoryFixture({
    admin: A.client,
    guard,
    prefix: "inv-test",
    variantKeys: ["A", "B", "C", "D", "E", "F", "G", "H"],
    inactiveKeys: ["G"],
  });
});

after(async () => {
  await fx?.cleanup([PZR, XAL]);
  await guard.verify();
});

describe("Apertura (conteo físico inicial)", () => {
  test("1. variante sin conteo → sin fila de balance (Sin contar)", async () => {
    assert.equal(await balance(v("A")), null);
  });

  test("2. operation PZR registra apertura de 5 → disponible 5", async () => {
    const key = randomUUID();
    keyA = key;
    const res = await open(OP, v("A"), PZR, 5, 0, key, "Conteo de vitrina");
    assert.equal(res.error, null, res.error?.message);
    assert.equal(res.data.available, 5);
    assert.equal(res.data.replayed, false);
    const b = await balance(v("A"));
    assert.deepEqual(b, { available: 5, reserved: 0, in_transit: 0, damaged: 0, on_hand: 5 });
  });

  test("3. mismo idempotency key repetido → sigue 5", async () => {
    const res = await open(OP, v("A"), PZR, 5, 0, keyA, "Conteo de vitrina");
    assert.equal(res.error, null, res.error?.message);
    assert.equal(res.data.replayed, true);
    assert.equal((await balance(v("A"))).available, 5);
    const { count } = await A.client
      .from("inventory_operations")
      .select("id", { count: "exact", head: true })
      .eq("variant_id", v("A"));
    assert.equal(count, 1);
  });

  test("3b. misma clave con otros datos → rechazada", async () => {
    const res = await open(OP, v("A"), PZR, 6, 0, keyA, "Conteo de vitrina");
    assert.equal(res.error?.code, "22023");
    assert.equal((await balance(v("A"))).available, 5);
  });

  test("4. segunda apertura distinta → rechazada", async () => {
    const res = await open(OP, v("A"), PZR, 9, 0);
    assert.equal(res.error?.code, "23505");
    assert.equal((await balance(v("A"))).available, 5);
  });

  test("5. operation intenta Xalapa → rechazo", async () => {
    const res = await open(OP, v("D"), XAL, 3, 0);
    assert.equal(res.error?.code, "42501");
    assert.equal(await balance(v("D"), XAL), null);
  });

  test("6. seller intenta apertura → rechazo", async () => {
    assert.equal((await open(SE, v("D"), PZR, 3, 0)).error?.code, "42501");
  });

  test("7. inactivo intenta apertura → rechazo", async () => {
    assert.equal((await open(IN, v("D"), PZR, 3, 0)).error?.code, "42501");
    assert.equal(await balance(v("D")), null);
  });

  test("8. apertura 7 disponibles + 1 dañada → 7/1, físico 8", async () => {
    const res = await open(OP, v("B"), PZR, 7, 1);
    assert.equal(res.error, null, res.error?.message);
    assert.deepEqual(await balance(v("B")), { available: 7, reserved: 0, in_transit: 0, damaged: 1, on_hand: 8 });
  });

  test("9. apertura 0 → inicializado y agotado, sin movimientos de delta 0", async () => {
    const res = await open(OP, v("C"), PZR, 0, 0);
    assert.equal(res.error, null, res.error?.message);
    assert.deepEqual(await balance(v("C")), { available: 0, reserved: 0, in_transit: 0, damaged: 0, on_hand: 0 });
    const ops = await A.client.from("inventory_operations").select("id, kind").eq("variant_id", v("C"));
    assert.equal(ops.data.length, 1);
    assert.equal(ops.data[0].kind, "opening");
    const movs = await A.client.from("inventory_movements").select("id").eq("variant_id", v("C"));
    assert.equal(movs.data.length, 0);
  });

  test("apertura rechazada para variante inactiva", async () => {
    assert.equal((await open(OP, v("G"), PZR, 1, 0)).error?.code, "22023");
  });

  test("apertura rechazada con cantidades inválidas", async () => {
    assert.equal((await open(OP, v("D"), PZR, -1, 0)).error?.code, "22023");
    assert.equal((await open(OP, v("D"), PZR, 1, 100001)).error?.code, "22023");
  });
});

describe("Ajustes y reclasificación (solo admin)", () => {
  test("10. admin ajuste +2 (pieza encontrada) → 7", async () => {
    const res = await adjust(A, v("A"), 2, "found");
    assert.equal(res.error, null, res.error?.message);
    assert.equal((await balance(v("A"))).available, 7);
  });

  test("11. admin ajuste −3 (faltante) → 4", async () => {
    const res = await adjust(A, v("A"), -3, "missing");
    assert.equal(res.error, null, res.error?.message);
    assert.equal((await balance(v("A"))).available, 4);
  });

  test("motivo incoherente con el signo → rechazado", async () => {
    assert.equal((await adjust(A, v("A"), -1, "found")).error?.code, "22023");
    assert.equal((await adjust(A, v("A"), 1, "missing")).error?.code, "22023");
  });

  test("12. negativo imposible (RPC) y ajuste sin apertura rechazado", async () => {
    const res = await adjust(A, v("A"), -5, "missing");
    assert.equal(res.error?.code, "23514");
    assert.equal((await balance(v("A"))).available, 4);
    assert.equal((await adjust(A, v("D"), 1, "found")).error?.code, "P0002");
  });

  test("13. operation no puede ajustar ni reclasificar después de la apertura", async () => {
    assert.equal((await adjust(OP, v("A"), 1, "found")).error?.code, "42501");
    assert.equal((await reclassify(OP, v("A"), "available", "damaged", 1, "damaged")).error?.code, "42501");
    assert.equal((await adjust(SE, v("A"), 1, "found")).error?.code, "42501");
    assert.equal((await balance(v("A"))).available, 4);
  });

  test("14. available → damaged conserva el total", async () => {
    const res = await reclassify(A, v("B"), "available", "damaged", 2, "damaged");
    assert.equal(res.error, null, res.error?.message);
    assert.deepEqual(await balance(v("B")), { available: 5, reserved: 0, in_transit: 0, damaged: 3, on_hand: 8 });
  });

  test("15. damaged → available conserva el total", async () => {
    const res = await reclassify(A, v("B"), "damaged", "available", 1, "recovered");
    assert.equal(res.error, null, res.error?.message);
    assert.deepEqual(await balance(v("B")), { available: 6, reserved: 0, in_transit: 0, damaged: 2, on_hand: 8 });
  });

  test("reclasificar más de lo existente → rechazado", async () => {
    assert.equal((await reclassify(A, v("B"), "damaged", "available", 3, "recovered")).error?.code, "23514");
  });

  test("ajuste repetido con la misma clave no se duplica", async () => {
    const key = randomUUID();
    const first = await adjust(A, v("B"), 1, "found", { key });
    const again = await adjust(A, v("B"), 1, "found", { key });
    assert.equal(first.error, null, first.error?.message);
    assert.equal(again.data.replayed, true);
    assert.equal((await balance(v("B"))).available, 7);
  });
});

describe("Escrituras directas (navegador) rechazadas", () => {
  test("16. escritura directa a balances rechazada", async () => {
    for (const who of [A, OP]) {
      const upd = await who.client.from("inventory_balances").update({ available: 999 }).eq("variant_id", v("A")).select("variant_id");
      assert.ok(upd.error, "update balance");
      const ins = await who.client.from("inventory_balances").insert({
        variant_id: v("D"),
        location_id: PZR,
        available: 50,
        opening_operation_id: randomUUID(),
        opened_by: who.userId,
        opened_at: new Date().toISOString(),
      });
      assert.ok(ins.error, "insert balance");
      const del = await who.client.from("inventory_balances").delete().eq("variant_id", v("A")).select("variant_id");
      assert.ok(del.error || del.data.length === 0, "delete balance");
    }
    assert.equal((await balance(v("A"))).available, 4);
  });

  test("17. escritura directa a movimientos y documentos rechazada", async () => {
    const someMovement = (await A.client.from("inventory_movements").select("id, operation_id").eq("variant_id", v("A")).limit(1).single()).data;
    for (const who of [A, OP]) {
      const ins = await who.client.from("inventory_movements").insert({
        operation_id: someMovement.operation_id,
        variant_id: v("A"),
        location_id: PZR,
        movement_type: "adjustment",
        bucket: "available",
        delta: 100,
        reason: "found",
        idempotency_key: randomUUID(),
        created_by: who.userId,
      });
      assert.ok(ins.error, "insert movimiento");
      const upd = await who.client.from("inventory_movements").update({ delta: 100 }).eq("id", someMovement.id).select("id");
      assert.ok(upd.error || upd.data.length === 0, "update movimiento");
      const del = await who.client.from("inventory_movements").delete().eq("id", someMovement.id).select("id");
      assert.ok(del.error || del.data.length === 0, "delete movimiento");
      const opUpd = await who.client.from("inventory_operations").update({ note: "x" }).eq("id", someMovement.operation_id).select("id");
      assert.ok(opUpd.error || opUpd.data.length === 0, "update documento");
    }
    const still = await A.client.from("inventory_movements").select("delta").eq("id", someMovement.id).single();
    assert.equal(still.error, null);
  });

  test("el historial es inmutable incluso para la clave de servidor (UPDATE)", async () => {
    const m = (await guard.service.from("inventory_movements").select("id").eq("variant_id", v("A")).limit(1).single()).data;
    const upd = await guard.service.from("inventory_movements").update({ delta: 100 }).eq("id", m.id);
    assert.equal(upd.error?.code, "42501");
  });
});

describe("Historial y conciliación", () => {
  test("18. historial registra actor, motivo y fecha", async () => {
    const { data, error } = await OP.client.rpc("inventory_history", { p_location_id: PZR, p_variant_id: v("A") });
    assert.equal(error, null, error?.message);
    assert.equal(data.length, 3); // apertura, +2, −3
    const opening = data.find((r) => r.kind === "opening");
    assert.equal(opening.reason, "opening_count");
    assert.equal(opening.available_delta, 5);
    assert.equal(opening.note, "Conteo de vitrina");
    assert.ok(opening.actor_name, "actor");
    assert.ok(!Number.isNaN(Date.parse(opening.created_at)), "fecha");
    const missing = data.find((r) => r.reason === "missing");
    assert.equal(missing.available_delta, -3);
    const movs = await A.client.from("inventory_movements").select("created_by, created_at, reason").eq("variant_id", v("A"));
    assert.ok(movs.data.every((m) => m.created_by && m.created_at && m.reason));
    assert.ok(movs.data.some((m) => m.created_by === OP.userId) && movs.data.some((m) => m.created_by === A.userId));
  });

  test("historial: operation no consulta Xalapa; seller no consulta", async () => {
    assert.equal((await OP.client.rpc("inventory_history", { p_location_id: XAL })).error?.code, "42501");
    assert.equal((await SE.client.rpc("inventory_history", { p_location_id: PZR })).error?.code, "42501");
  });

  test("19. conciliación ledger/balance correcta (incluye apertura en cero) y detecta diferencias", async () => {
    const ours = new Set(Object.values(fx.variants));
    const rec = await A.client.rpc("admin_inventory_reconciliation", { p_location_id: PZR });
    assert.equal(rec.error, null, rec.error?.message);
    assert.deepEqual(rec.data.filter((r) => ours.has(r.variant_id)), []);

    // Alteración deliberada SOLO del balance de prueba C (con la clave de servidor) para
    // demostrar que la conciliación la detecta; se restaura de inmediato.
    const tamper = await guard.service.from("inventory_balances").update({ available: 2 }).eq("variant_id", v("C")).eq("location_id", PZR);
    assert.equal(tamper.error, null, tamper.error?.message);
    try {
      const bad = await A.client.rpc("admin_inventory_reconciliation", { p_location_id: PZR });
      const diff = bad.data.filter((r) => r.variant_id === v("C"));
      assert.equal(diff.length, 1);
      assert.equal(diff[0].bucket, "available");
      assert.equal(Number(diff[0].difference), 2);
      // No corrige: el balance sigue alterado hasta que alguien lo resuelva.
      assert.equal((await balance(v("C"))).available, 2);
    } finally {
      await guard.service.from("inventory_balances").update({ available: 0 }).eq("variant_id", v("C")).eq("location_id", PZR);
    }
    assert.equal((await balance(v("C"))).available, 0);
  });

  test("conciliación: solo admin", async () => {
    assert.equal((await OP.client.rpc("admin_inventory_reconciliation")).error?.code, "42501");
    assert.equal((await SE.client.rpc("admin_inventory_reconciliation")).error?.code, "42501");
  });
});

describe("Concurrencia", () => {
  test("20. ajustes simultáneos no producen negativos", async () => {
    assert.equal((await open(A, v("E"), PZR, 3, 0)).error, null);
    const results = await Promise.all(Array.from({ length: 8 }, () => adjust(A, v("E"), -1, "missing")));
    const ok = results.filter((r) => !r.error);
    const rejected = results.filter((r) => r.error);
    assert.equal(ok.length, 3);
    assert.ok(rejected.every((r) => r.error.code === "23514"), rejected.map((r) => r.error.code).join(","));
    assert.equal((await balance(v("E"))).available, 0);
  });

  test("aperturas simultáneas con claves distintas: solo una crea el balance", async () => {
    const results = await Promise.all(Array.from({ length: 5 }, (_, i) => open(OP, v("D"), PZR, i + 1, 0)));
    const ok = results.filter((r) => !r.error);
    assert.equal(ok.length, 1);
    assert.ok(results.filter((r) => r.error).every((r) => r.error.code === "23505"));
    const b = await balance(v("D"));
    assert.equal(b.available, ok[0].data.available);
    const { count } = await A.client.from("inventory_operations").select("id", { count: "exact", head: true }).eq("variant_id", v("D"));
    assert.equal(count, 1);
  });

  test("reintentos simultáneos con la misma clave: una sola apertura", async () => {
    const key = randomUUID();
    const results = await Promise.all(Array.from({ length: 4 }, () => open(OP, v("F"), PZR, 4, 0, key)));
    assert.ok(results.every((r) => !r.error), results.map((r) => r.error?.message).join(","));
    assert.equal(results.filter((r) => r.data.replayed === false).length, 1);
    assert.equal((await balance(v("F"))).available, 4);
  });

  test("reintentos simultáneos de un ajuste con la misma clave: un solo efecto y todos reciben el resultado", async () => {
    // Con 1 disponible: sin la re-comprobación tras el bloqueo, los reintentos que
    // esperaban el lock veían 0 y respondían "dejaría existencias negativas".
    for (let round = 0; round < 3; round++) {
      const current = (await balance(v("F"))).available;
      if (current !== 1) {
        const set = await adjust(A, v("F"), 1 - current, current > 1 ? "missing" : "found");
        assert.equal(set.error, null, set.error?.message);
      }
      const key = randomUUID();
      const results = await Promise.all(Array.from({ length: 6 }, () => adjust(A, v("F"), -1, "missing", { key })));
      assert.ok(results.every((r) => !r.error), results.map((r) => r.error?.code).join(","));
      assert.equal(results.filter((r) => r.data.replayed === false).length, 1);
      assert.equal((await balance(v("F"))).available, 0);
    }
  });

  test("conciliación tras la concurrencia", async () => {
    const ours = new Set(Object.values(fx.variants));
    const rec = await A.client.rpc("admin_inventory_reconciliation");
    assert.deepEqual(rec.data.filter((r) => ours.has(r.variant_id)), []);
  });
});

describe("Lectura y trazabilidad", () => {
  test("21. usuario anónimo no ve cantidades internas", async () => {
    for (const table of ["inventory_balances", "inventory_movements", "inventory_operations"]) {
      const res = await anon.from(table).select("*").limit(1);
      assert.ok(res.error || res.data.length === 0, table);
    }
    assert.ok((await anon.rpc("inventory_open", {
      p_variant_id: v("H"), p_location_id: PZR, p_available: 1, p_damaged: 0, p_idempotency_key: randomUUID(),
    })).error);
    assert.ok((await anon.rpc("inventory_history", { p_location_id: PZR })).error);
  });

  test("seller no recibe acceso a inventario en Fase 3A", async () => {
    for (const table of ["inventory_balances", "inventory_movements", "inventory_operations"]) {
      const res = await SE.client.from(table).select("*").eq("location_id", PZR);
      assert.ok(res.error || res.data.length === 0, table);
    }
  });

  test("operation solo ve sus ubicaciones", async () => {
    const res = await OP.client.from("inventory_balances").select("location_id").in("variant_id", Object.values(fx.variants));
    assert.equal(res.error, null);
    assert.ok(res.data.length > 0 && res.data.every((r) => r.location_id === PZR));
  });

  test("no se borra una variante ni un producto con historial de inventario", async () => {
    const delVariant = await A.client.from("product_variants").delete().eq("id", v("A")).select("id");
    assert.equal(delVariant.error?.code, "23503");
    const delProduct = await A.client.from("products").delete().eq("id", fx.productId).select("id");
    assert.equal(delProduct.error?.code, "23503");
    assert.ok(await balance(v("A")));
  });

  test("producto archivado no admite nueva apertura", async () => {
    const arch = await A.client.from("products").update({ status: "archived" }).eq("id", fx.productId);
    assert.equal(arch.error, null, arch.error?.message);
    assert.equal((await open(OP, v("H"), PZR, 1, 0)).error?.code, "22023");
    assert.equal(await balance(v("H")), null);
  });
});
