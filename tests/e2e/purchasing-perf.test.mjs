/**
 * Regresión de rendimiento del panel (Fase 3B).
 *
 * Diagnóstico (2026-10-05): abrir /panel/compras/[id] tardaba 0.6–0.8 s con un
 * servidor sano (11 consultas: el layout cargaba todo el catálogo y el
 * directorio de usuarios en cada navegación; perfil→ubicaciones y
 * detalle→auxiliares en serie). Tras la corrección: ~0.4 s y 6 consultas.
 * Los 30–180 s observados venían de un `next dev` huérfano degradado.
 *
 * Esta prueba evita regresiones evidentes sin umbrales frágiles:
 *  - el detalle de una compra (vacía y con líneas) responde en < 5 s en caliente;
 *  - el tamaño de la orden no cambia el orden de magnitud del tiempo;
 *  - el layout NO envía el catálogo completo a pantallas que no lo usan.
 *
 * Requisitos: `npm run dev` y `npm run test:users`. Uso: npm run test:panel
 */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { loadDevEnv } from "../../scripts/dev/env.mjs";
import { createInventoryFixture } from "../helpers/inventory-fixture.mjs";
import { createPurchasingFixture } from "../helpers/purchasing-fixture.mjs";
import { createRealDataGuard } from "../helpers/real-data-guard.mjs";

const { url, publishableKey, secretKey } = loadDevEnv({ requireSecret: true, requireTestUsers: true });
const BASE = process.env.PANEL_BASE_URL ?? "http://localhost:3000";
const guard = createRealDataGuard({ url, secretKey });
/** Límite holgado: detecta decenas de segundos, no variaciones de red. */
const WARM_LIMIT_MS = 5000;

async function cookieFor(key) {
  const jar = new Map();
  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const { error } = await supabase.auth.signInWithPassword({
    email: process.env[`MOR_TEST_${key}_EMAIL`],
    password: process.env[`MOR_TEST_${key}_PASSWORD`],
  });
  assert.equal(error, null, `login ${key}: ${error?.message}`);
  return [...jar].map(([n, v]) => `${n}=${v}`).join("; ");
}

async function timedGet(path, cookie) {
  const t = performance.now();
  const res = await fetch(`${BASE}${path}`, { headers: { cookie }, redirect: "manual" });
  const html = await res.text();
  return { status: res.status, ms: performance.now() - t, html };
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

let cookies, A, PZR, XAL, inv, pur, emptyOrder, fullOrder;

before(async () => {
  await guard.snapshot();
  const health = await fetch(`${BASE}/panel/login`).catch(() => null);
  assert.ok(health, `No hay servidor en ${BASE}. Ejecuta npm run dev.`);
  cookies = { admin: await cookieFor("ADMIN"), operation: await cookieFor("OPERATION") };
  A = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  assert.equal((await A.auth.signInWithPassword({ email: process.env.MOR_TEST_ADMIN_EMAIL, password: process.env.MOR_TEST_ADMIN_PASSWORD })).error, null);
  const locs = (await A.from("locations").select("id, code")).data;
  PZR = locs.find((l) => l.code === "PZR").id;
  XAL = locs.find((l) => l.code === "XAL").id;

  inv = await createInventoryFixture({ admin: A, guard, prefix: "perf-test", variantKeys: ["A", "B"] });
  pur = createPurchasingFixture({ guard, tag: inv.tag });
  const sup = await A.from("suppliers").insert({ name: `${pur.supplierPrefix} Perf`, kind: "aliexpress" }).select("id").single();
  assert.equal(sup.error, null, sup.error?.message);
  pur.trackSupplier(sup.data.id);
  const create = async () => {
    const r = await A.rpc("admin_purchase_order_create", {
      p_supplier_id: sup.data.id, p_destination_id: PZR, p_currency: "MXN", p_order_date: "2026-10-04",
    });
    assert.equal(r.error, null, r.error?.message);
    return pur.trackOrder(r.data.id);
  };
  emptyOrder = await create();
  fullOrder = await create();
  for (const [k, qty] of [["A", 5], ["B", 3]]) {
    const r = await A.rpc("admin_purchase_order_add_item", { p_order_id: fullOrder, p_variant_id: inv.variants[k], p_quantity: qty, p_unit_cost_minor: 100 });
    assert.equal(r.error, null, r.error?.message);
  }
});

after(async () => {
  await pur?.cleanup();
  await inv?.cleanup([PZR, XAL]);
  await guard.verify();
});

describe("Rendimiento del detalle de compra", () => {
  test(`detalle de borrador vacío y con líneas: mediana en caliente < ${WARM_LIMIT_MS} ms`, async () => {
    await timedGet(`/panel/compras/${emptyOrder}`, cookies.admin); // calentamiento (compilación en dev)
    const empty = [];
    const full = [];
    for (let i = 0; i < 3; i++) {
      const e = await timedGet(`/panel/compras/${emptyOrder}`, cookies.admin);
      const f = await timedGet(`/panel/compras/${fullOrder}`, cookies.admin);
      assert.equal(e.status, 200);
      assert.equal(f.status, 200);
      empty.push(e.ms);
      full.push(f.ms);
    }
    const me = median(empty);
    const mf = median(full);
    console.log(`  mediana detalle vacío ${me.toFixed(0)} ms · con 2 líneas ${mf.toFixed(0)} ms`);
    assert.ok(me < WARM_LIMIT_MS, `detalle vacío: ${me.toFixed(0)} ms`);
    assert.ok(mf < WARM_LIMIT_MS, `detalle con líneas: ${mf.toFixed(0)} ms`);
    // Una orden casi vacía no debe costar órdenes de magnitud distintos a una pequeña (sin trabajo global).
    assert.ok(Math.max(me, mf) < 5 * Math.min(me, mf) + 500, `vacío ${me.toFixed(0)} vs líneas ${mf.toFixed(0)}`);
  });

  test("el layout no envía el catálogo completo a pantallas que no lo usan", async () => {
    // Recepciones (operation) y la lista de compras (admin) no usan el catálogo: el SKU de una
    // variante que no aparece en ninguna orden recibida/listada no debe viajar al navegador.
    const skuB = `${inv.skuPrefix}B`;
    const rec = await timedGet("/panel/recepciones", cookies.operation);
    assert.equal(rec.status, 200);
    assert.ok(!rec.html.includes(skuB), "recepciones no debe incluir el catálogo");
    const list = await timedGet("/panel/compras", cookies.admin);
    assert.equal(list.status, 200);
    assert.ok(!list.html.includes(skuB), "lista de compras no debe incluir el catálogo");
    // Productos sí lo usa y lo carga en su propia página.
    const products = await timedGet("/panel/productos", cookies.admin);
    assert.ok(products.html.includes(skuB), "Productos debe seguir mostrando el catálogo");
  });
});
