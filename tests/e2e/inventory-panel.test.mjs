/**
 * Fase 3A · /panel/inventario a través de Next (páginas + Server Actions).
 * Complementa tests/rls/inventory.test.mjs (base de datos directa): aquí se
 * prueba lo que recibe cada rol y que las Server Actions validan en servidor.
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
import { createRealDataGuard } from "../helpers/real-data-guard.mjs";

const { url, publishableKey, secretKey } = loadDevEnv({ requireSecret: true, requireTestUsers: true });
const BASE = process.env.PANEL_BASE_URL ?? "http://localhost:3000";
const guard = createRealDataGuard({ url, secretKey });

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

/** Id público de una Server Action importada por un componente cliente de la página. */
async function findActionId(name, path, cookie) {
  const html = (await page(path, cookie)).html;
  const srcs = [...html.matchAll(/src="(\/_next\/static\/[^"]+\.js)"/g)].map((m) => m[1]);
  for (const src of srcs) {
    const js = await (await fetch(`${BASE}${src}`)).text();
    const m = js.match(new RegExp(`"([0-9a-f]{40,})":\\{"name":"${name}"\\}`));
    if (m) return m[1];
  }
  return null;
}

/** Invoca una Server Action (prevState, formData) como lo hace React. */
async function callAction(id, cookie, fields) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(`_1_${k}`, String(v));
  fd.set("0", JSON.stringify([{ ok: false, message: null }, "$K1"]));
  const res = await fetch(`${BASE}/panel/inventario`, {
    method: "POST",
    headers: { cookie, "Next-Action": id, Accept: "text/x-component" },
    body: fd,
  });
  return { status: res.status, body: await res.text() };
}

let cookies, A, fx, PZR, XAL, openId, adjustId;

async function balance(variantId) {
  const { data } = await A.from("inventory_balances").select("available, damaged").eq("variant_id", variantId).eq("location_id", PZR).maybeSingle();
  return data;
}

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
  const login = await A.auth.signInWithPassword({ email: process.env.MOR_TEST_ADMIN_EMAIL, password: process.env.MOR_TEST_ADMIN_PASSWORD });
  assert.equal(login.error, null);
  const locs = (await A.from("locations").select("id, code")).data;
  PZR = locs.find((l) => l.code === "PZR").id;
  XAL = locs.find((l) => l.code === "XAL").id;
  fx = await createInventoryFixture({ admin: A, guard, prefix: "inv-e2e", variantKeys: ["A", "B"] });
});

after(async () => {
  await fx?.cleanup([PZR, XAL]);
  await guard.verify();
});

describe("/panel/inventario por rol", () => {
  test("operation: ve su variante como Sin contar y puede registrar conteo; sin ajustes ni conciliación", async () => {
    const { status, html } = await page("/panel/inventario", cookies.operation);
    assert.equal(status, 200);
    assert.ok(html.includes(`${fx.skuPrefix}A`), "SKU de prueba");
    assert.ok(html.includes("Sin contar"));
    assert.ok(html.includes("Registrar conteo inicial"));
    assert.ok(html.includes("Poza Rica"));
    for (const marker of ["Inventario conciliado", "diferencia(s)", "Xalapa"]) {
      assert.ok(!html.includes(marker), `operation NO debía recibir "${marker}"`);
    }
  });

  test("operation no puede abrir otra ubicación por URL (se queda en las suyas)", async () => {
    const { html } = await page("/panel/inventario?ubicacion=XAL", cookies.operation);
    assert.ok(html.includes("Poza Rica") && !html.includes("Xalapa"));
  });

  test("admin: ve conciliación y todas las ubicaciones", async () => {
    const { status, html } = await page("/panel/inventario", cookies.admin);
    assert.equal(status, 200);
    assert.ok(html.includes("Inventario conciliado"));
    assert.ok(html.includes("Xalapa"));
  });

  test("seller: sin datos de inventario (sin permisos nuevos en 3A)", async () => {
    const { status, html } = await page("/panel/inventario", cookies.seller);
    assert.equal(status, 200);
    assert.ok(html.includes("se habilitará en una siguiente fase"));
    assert.ok(!html.includes(fx.skuPrefix));
    const hist = await page("/panel/inventario/historial?ubicacion=PUE", cookies.seller);
    assert.equal(hist.status, 307);
  });

  test("inactivo y anónimo: redirigidos al acceso", async () => {
    const inactive = await page("/panel/inventario", cookies.inactive);
    assert.equal(inactive.status, 307);
    assert.match(inactive.location ?? "", /\/panel\/login\?estado=inactiva/);
    const anon = await page("/panel/inventario");
    assert.equal(anon.status, 307);
    assert.match(anon.location ?? "", /\/panel\/login/);
  });
});

describe("Server Actions de inventario llamadas directamente", () => {
  before(async () => {
    openId = await findActionId("openInventory", "/panel/inventario", cookies.operation);
    adjustId = await findActionId("adjustInventory", "/panel/inventario", cookies.operation);
    assert.ok(openId && adjustId, "no se encontraron los ids de las acciones");
  });

  const openFields = (key, available = 3, damaged = 1) => ({
    variant_id: fx.variants.A,
    location_id: PZR,
    available,
    damaged,
    idempotency_key: key,
    note: "Conteo e2e",
  });

  test("seller e inactivo: openInventory directo → rechazado", async () => {
    for (const role of ["seller", "inactive"]) {
      const r = await callAction(openId, cookies[role], openFields(randomUUID()));
      assert.ok(r.body.includes("No tienes permiso"), `${role} debía ser rechazado`);
    }
    assert.equal(await balance(fx.variants.A), null);
  });

  test("operation: Xalapa directo → rechazado", async () => {
    const r = await callAction(openId, cookies.operation, { ...openFields(randomUUID()), location_id: XAL });
    assert.ok(r.body.includes("No tienes asignada esta ubicación"), r.body.slice(0, 300));
  });

  test("operation: cantidad inválida → validación del servidor", async () => {
    const r = await callAction(openId, cookies.operation, openFields(randomUUID(), -2));
    assert.ok(r.body.includes("escribe un número entero"));
  });

  test("operation registra el conteo; el reintento con la misma clave no duplica", async () => {
    const key = randomUUID();
    const first = await callAction(openId, cookies.operation, openFields(key));
    assert.ok(first.body.includes("Conteo registrado: 3 disponibles, 1 dañadas."), first.body.slice(0, 300));
    const again = await callAction(openId, cookies.operation, openFields(key));
    assert.ok(again.body.includes("no se duplicó"));
    assert.deepEqual(await balance(fx.variants.A), { available: 3, damaged: 1 });
    const second = await callAction(openId, cookies.operation, openFields(randomUUID(), 9, 0));
    assert.ok(second.body.includes("ya tiene conteo inicial"));
  });

  test("operation no ajusta; admin sí", async () => {
    const fields = {
      variant_id: fx.variants.A,
      location_id: PZR,
      bucket: "available",
      direction: "add",
      quantity: 2,
      reason: "found",
      note: "e2e",
      idempotency_key: randomUUID(),
    };
    const denied = await callAction(adjustId, cookies.operation, fields);
    assert.ok(denied.body.includes("No tienes permiso"));
    const ok = await callAction(adjustId, cookies.admin, { ...fields, idempotency_key: randomUUID() });
    assert.ok(ok.body.includes("Ajuste registrado (+2)."), ok.body.slice(0, 300));
    assert.deepEqual(await balance(fx.variants.A), { available: 5, damaged: 1 });
  });

  test("historial: operation ve actor, motivo y nota de su ubicación", async () => {
    const { status, html } = await page(`/panel/inventario/historial?ubicacion=PZR&variante=${fx.variants.A}`, cookies.operation);
    assert.equal(status, 200);
    for (const marker of ["Conteo inicial", "Conteo físico", "Pieza encontrada", "Conteo e2e", "Operación Poza Rica (test)"]) {
      assert.ok(html.includes(marker), `historial debía mostrar "${marker}"`);
    }
    const xal = await page("/panel/inventario/historial?ubicacion=XAL", cookies.operation);
    assert.equal(xal.status, 307);
  });

  test("tras el conteo la variante aparece con existencias y sigue conciliado", async () => {
    const { html } = await page("/panel/inventario", cookies.admin);
    assert.ok(html.includes("Inventario conciliado"));
    // La lista abre en "Sin contar" mientras queden variantes sin conteo (B); la fila
    // contada llega en los datos de la página con su estado y saldo.
    const row = html.match(new RegExp(`\\\\"sku\\\\":\\\\"${fx.skuPrefix}A\\\\".{0,400}?\\\\"status\\\\":\\\\"(\\w+)\\\\"`));
    assert.equal(row?.[1], "in_stock", "estado de la fila contada");
  });
});
