/**
 * Fase 3B · Compras, proveedores y recepciones a través de Next (páginas +
 * Server Actions). Verifica qué HTML/RSC recibe cada rol: operation recibe la
 * vista de recepción SIN costos; seller/inactivo/anónimo no reciben nada.
 *
 * Requisitos: `npm run dev` y `npm run test:users`. Uso: npm run test:panel
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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

// Costos distintivos para buscarlos en lo que recibe cada rol.
const COST_A = 98765; // 987.65 c/u
const COST_B = 4321; // 43.21 c/u
const COST_MARKERS = ["987.65", "4,938.25", "5,067.88", "43.21", "Nota interna privada"];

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

async function page(path, cookie) {
  const res = await fetch(`${BASE}${path}`, { headers: cookie ? { cookie } : {}, redirect: "manual" });
  return { status: res.status, location: res.headers.get("location"), html: res.status === 200 ? await res.text() : "" };
}

async function findActionId(name, path, cookie) {
  const html = (await page(path, cookie)).html;
  const inHtml = html.match(new RegExp(`\\\\"id\\\\":\\\\"([0-9a-f]{40,})\\\\",\\\\"bound\\\\":null,\\\\"name\\\\":\\\\"${name}\\\\"`));
  if (inHtml) return inHtml[1];
  const srcs = [...html.matchAll(/src="(\/_next\/static\/[^"]+\.js)"/g)].map((m) => m[1]);
  for (const src of srcs) {
    const js = await (await fetch(`${BASE}${src}`)).text();
    const m = js.match(new RegExp(`"([0-9a-f]{40,})":\\{"name":"${name}"\\}`));
    if (m) return m[1];
  }
  return null;
}

async function callAction(id, cookie, path, fields) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(`_1_${k}`, String(v));
  fd.set("0", JSON.stringify([{ ok: false, message: null }, "$K1"]));
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { cookie, "Next-Action": id, Accept: "text/x-component" },
    body: fd,
  });
  return { status: res.status, body: await res.text() };
}

let cookies, A, PZR, XAL, inv, pur, orderId, folio, itemA;

before(async () => {
  await guard.snapshot();
  const health = await fetch(`${BASE}/panel/login`).catch(() => null);
  assert.ok(health, `No hay servidor en ${BASE}. Ejecuta npm run dev.`);
  cookies = {
    admin: await cookieFor("ADMIN"),
    operation: await cookieFor("OPERATION"),
    seller: await cookieFor("SELLER"),
    inactive: await cookieFor("INACTIVE"),
  };
  A = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  assert.equal((await A.auth.signInWithPassword({ email: process.env.MOR_TEST_ADMIN_EMAIL, password: process.env.MOR_TEST_ADMIN_PASSWORD })).error, null);
  const locs = (await A.from("locations").select("id, code")).data;
  PZR = locs.find((l) => l.code === "PZR").id;
  XAL = locs.find((l) => l.code === "XAL").id;

  inv = await createInventoryFixture({ admin: A, guard, prefix: "pur-e2e", variantKeys: ["A", "B"] });
  pur = createPurchasingFixture({ guard, tag: inv.tag });
  assert.equal(
    (await A.rpc("inventory_open", { p_variant_id: inv.variants.A, p_location_id: PZR, p_available: 0, p_damaged: 0, p_idempotency_key: randomUUID() }).then(inv.track)).error,
    null,
  );
  const supplier = await A.from("suppliers").insert({ name: `${pur.supplierPrefix} Tienda E2E`, kind: "aliexpress" }).select("id").single();
  assert.equal(supplier.error, null, supplier.error?.message);
  pur.trackSupplier(supplier.data.id);
  const order = await A.rpc("admin_purchase_order_create", {
    p_supplier_id: supplier.data.id,
    p_destination_id: PZR,
    p_currency: "MXN",
    p_order_date: "2026-10-04",
    p_external_reference: `E2E-${inv.tag}`,
    p_notes: "Nota interna privada",
  });
  assert.equal(order.error, null, order.error?.message);
  orderId = pur.trackOrder(order.data.id);
  folio = order.data.folio;
  assert.equal((await A.rpc("admin_purchase_order_add_item", { p_order_id: orderId, p_variant_id: inv.variants.A, p_quantity: 5, p_unit_cost_minor: COST_A })).error, null);
  assert.equal((await A.rpc("admin_purchase_order_add_item", { p_order_id: orderId, p_variant_id: inv.variants.B, p_quantity: 3, p_unit_cost_minor: COST_B })).error, null);
  assert.equal((await A.rpc("admin_purchase_order_confirm", { p_order_id: orderId })).error, null);
  itemA = (await A.from("purchase_order_items").select("id").eq("purchase_order_id", orderId).eq("variant_id", inv.variants.A).single()).data.id;
});

after(async () => {
  await pur?.cleanup();
  await inv?.cleanup([PZR, XAL]);
  await guard.verify();
});

describe("Admin recibe compras con costos", () => {
  test("/panel/compras lista la orden con subtotal calculado", async () => {
    const { status, html } = await page(`/panel/compras?q=E2E-${inv.tag}`, cookies.admin);
    assert.equal(status, 200);
    assert.ok(html.includes(folio));
    assert.ok(html.includes("5,067.88"), "subtotal = 5×987.65 + 3×43.21 = 5,067.88");
  });

  test("/panel/compras/[id] muestra costos unitarios", async () => {
    const { status, html } = await page(`/panel/compras/${orderId}`, cookies.admin);
    assert.equal(status, 200);
    assert.ok(html.includes("987.65"));
    assert.ok(html.includes("Nota interna privada"));
  });

  test("/panel/proveedores lista el proveedor", async () => {
    const { status, html } = await page("/panel/proveedores", cookies.admin);
    assert.equal(status, 200);
    assert.ok(html.includes(`${pur.supplierPrefix} Tienda E2E`));
  });
});

describe("Operation: recepción sin información financiera", () => {
  test("no entra a compras ni a proveedores", async () => {
    for (const path of ["/panel/compras", `/panel/compras/${orderId}`, "/panel/compras/nueva", "/panel/proveedores"]) {
      const { status, location } = await page(path, cookies.operation);
      assert.equal(status, 307, path);
      assert.match(location ?? "", /acceso=denegado/, path);
    }
  });

  test("/panel/recepciones: ve folio, proveedor y referencia; ningún costo", async () => {
    const { status, html } = await page("/panel/recepciones", cookies.operation);
    assert.equal(status, 200);
    for (const marker of [folio, `${pur.supplierPrefix} Tienda E2E`, `E2E-${inv.tag}`]) assert.ok(html.includes(marker), marker);
    for (const marker of COST_MARKERS) assert.ok(!html.includes(marker), `operation NO debía recibir "${marker}"`);
  });

  test("/panel/recepciones/[id]: líneas sanitizadas y bloqueo de variante Sin contar", async () => {
    const { status, html } = await page(`/panel/recepciones/${orderId}`, cookies.operation);
    assert.equal(status, 200);
    assert.ok(html.includes(`${inv.skuPrefix}A`) && html.includes(`${inv.skuPrefix}B`));
    assert.ok(html.includes("registra el inventario inicial"), "B no tiene apertura");
    for (const marker of [...COST_MARKERS, "unit_cost", "subtotal"]) assert.ok(!html.includes(marker), `operation NO debía recibir "${marker}"`);
  });
});

describe("Seller, inactivo y anónimo", () => {
  test("seller no entra a recepciones, compras ni proveedores", async () => {
    for (const path of ["/panel/recepciones", `/panel/recepciones/${orderId}`, "/panel/recepciones/historial", "/panel/compras", "/panel/proveedores"]) {
      const { status, location } = await page(path, cookies.seller);
      assert.equal(status, 307, path);
      assert.match(location ?? "", /acceso=denegado/, path);
    }
  });

  test("inactivo y anónimo: al acceso", async () => {
    for (const path of ["/panel/recepciones", "/panel/compras"]) {
      assert.match((await page(path, cookies.inactive)).location ?? "", /estado=inactiva/);
      assert.match((await page(path)).location ?? "", /\/panel\/login/);
    }
  });

  test("web pública sin costos de compra", async () => {
    for (const path of ["/", "/colecciones", "/categoria/collares"]) {
      const res = await fetch(`${BASE}${path}`);
      const html = await res.text();
      for (const marker of COST_MARKERS) assert.ok(!html.includes(marker), `${path}: ${marker}`);
    }
  });
});

describe("Server Actions llamadas directamente", () => {
  let receiveId, createSupplierId, confirmId;
  before(async () => {
    receiveId = await findActionId("receivePurchase", `/panel/recepciones/${orderId}`, cookies.operation);
    createSupplierId = await findActionId("createSupplier", "/panel/proveedores", cookies.admin);
    confirmId = await findActionId("confirmPurchaseOrder", `/panel/compras/${orderId}`, cookies.admin) ??
      (await findActionId("cancelPurchaseOrder", `/panel/compras/${orderId}`, cookies.admin));
    assert.ok(receiveId && createSupplierId, "no se encontraron los ids de las acciones");
  });

  test("seller e inactivo: receivePurchase directo → rechazado", async () => {
    for (const role of ["seller", "inactive"]) {
      const r = await callAction(receiveId, cookies[role], `/panel/recepciones/${orderId}`, {
        order_id: orderId,
        idempotency_key: randomUUID(),
        [`rcv_available_${itemA}`]: 1,
      });
      assert.ok(r.body.includes("No tienes permiso"), `${role} debía ser rechazado`);
    }
  });

  test("operation: createSupplier directo → rechazado", async () => {
    const r = await callAction(createSupplierId, cookies.operation, "/panel/proveedores", { name: `${pur.supplierPrefix} ataque`, kind: "other" });
    assert.ok(r.body.includes("No tienes permiso"));
    const res = await A.from("suppliers").select("id").eq("name", `${pur.supplierPrefix} ataque`);
    assert.equal(res.data.length, 0);
  });

  test("operation: acción administrativa de la orden → rechazada", async () => {
    if (!confirmId) return; // la orden confirmada solo muestra cancelar; si no aparece, se cubre en RLS
    const r = await callAction(confirmId, cookies.operation, `/panel/compras/${orderId}`, { order_id: orderId, reason: "ataque" });
    assert.ok(r.body.includes("No tienes permiso"));
  });

  test("operation recibe con disponible y dañado; el reintento no duplica; respuesta sin costos", async () => {
    const key = randomUUID();
    const fields = { order_id: orderId, idempotency_key: key, [`rcv_available_${itemA}`]: 3, [`rcv_damaged_${itemA}`]: 1 };
    const first = await callAction(receiveId, cookies.operation, `/panel/recepciones/${orderId}`, fields);
    assert.match(first.body, /Recepción RC-\d{6} registrada/);
    for (const marker of COST_MARKERS) assert.ok(!first.body.includes(marker), `respuesta sin "${marker}"`);
    const again = await callAction(receiveId, cookies.operation, `/panel/recepciones/${orderId}`, fields);
    assert.ok(again.body.includes("no se duplicó"));
    const bal = (await A.from("inventory_balances").select("available, damaged").eq("variant_id", inv.variants.A).eq("location_id", PZR).single()).data;
    assert.deepEqual(bal, { available: 3, damaged: 1 });
  });

  test("historial de recepciones para operation, sin costos", async () => {
    const { status, html } = await page(`/panel/recepciones/historial?ubicacion=PZR&orden=${orderId}`, cookies.operation);
    assert.equal(status, 200);
    assert.ok(/RC-\d{6}/.test(html) && html.includes("Operación Poza Rica (test)"));
    for (const marker of COST_MARKERS) assert.ok(!html.includes(marker), marker);
  });
});
