/**
 * Pruebas de seguridad DIRECTAS contra Supabase (sin pasar por la UI).
 * Cada cliente usa la Data API con la publishable key, igual que un navegador:
 * lo que aquí se rechaza, se rechaza para cualquier atacante con esa clave.
 *
 * Requisitos: base de DESARROLLO con migraciones aplicadas y `npm run test:users`.
 * Uso: npm run test:rls
 *
 * Los fixtures (productos de prueba) los crea el admin de prueba y se borran al final.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { loadDevEnv } from "../../scripts/dev/env.mjs";
import { createRealDataGuard } from "../helpers/real-data-guard.mjs";

const { url, publishableKey } = loadDevEnv({ requireTestUsers: true });
const opts = { auth: { persistSession: false, autoRefreshToken: false } };

async function signedIn(key) {
  const client = createClient(url, publishableKey, opts);
  const { data, error } = await client.auth.signInWithPassword({
    email: process.env[`MOR_TEST_${key}_EMAIL`],
    password: process.env[`MOR_TEST_${key}_PASSWORD`],
  });
  assert.equal(error, null, `login ${key}: ${error?.message}`);
  return { client, userId: data.user.id };
}

/** Un acceso denegado puede ser error (sin grant / RPC 42501) o 0 filas (RLS). */
function assertDeniedOrEmpty(res, label) {
  if (res.error) return;
  const rows = Array.isArray(res.data) ? res.data : res.data ? [res.data] : [];
  assert.equal(rows.length, 0, `${label}: se esperaban 0 filas o error, llegaron ${rows.length}`);
}

function assertError(res, label, code) {
  assert.ok(res.error, `${label}: se esperaba error y la operación tuvo éxito`);
  if (code) assert.equal(res.error.code, code, `${label}: código ${res.error.code} (${res.error.message})`);
}

const anon = createClient(url, publishableKey, opts);
let A, OP, SE, IN; // admin, operation PZR, seller PUE, inactivo
const tag = randomUUID().slice(0, 8).toUpperCase();
const fx = {}; // fixtures

// Salvaguarda: lo que existía antes de la suite debe seguir existiendo después.
const guard = createRealDataGuard(loadDevEnv({ requireSecret: true }));
before(() => guard.snapshot());

before(async () => {
  [A, OP, SE, IN] = await Promise.all(["ADMIN", "OPERATION", "SELLER", "INACTIVE"].map(signedIn));

  const { data: cat, error: catErr } = await A.client.from("categories").select("id").eq("slug", "anillos").single();
  assert.equal(catErr, null, catErr?.message);
  fx.categoryId = cat.id;

  const mk = async (suffix, status) => {
    const { data, error } = await A.client
      .from("products")
      .insert({ name: `RLS Test ${suffix} ${tag}`, slug: `rls-test-${suffix}-${tag.toLowerCase()}`, category_id: cat.id, status })
      .select("id")
      .single();
    assert.equal(error, null, `fixture ${suffix}: ${error?.message}`);
    return data.id;
  };

  fx.draft = await mk("draft", "draft");
  fx.activeUnpublished = await mk("active", "active");
  fx.published = await mk("published", "active");

  const { data: v, error: vErr } = await A.client
    .from("product_variants")
    .insert({ product_id: fx.published, sku: `TEST-${tag}-G-T7`, finish: "Tono dorado", size: "7", price_cents: 45000 })
    .select("id")
    .single();
  assert.equal(vErr, null, vErr?.message);
  fx.variant = v.id;

  const { error: vErr2 } = await A.client
    .from("product_variants")
    .insert({ product_id: fx.activeUnpublished, sku: `TEST-${tag}-S`, price_cents: 38000 });
  assert.equal(vErr2, null, vErr2?.message);

  const { error: iErr } = await A.client
    .from("product_images")
    .insert({ product_id: fx.published, storage_path: `tests/${tag}.jpg`, alt: "prueba", is_primary: true });
  assert.equal(iErr, null, iErr?.message);

  const { error: pubErr } = await A.client.from("products").update({ published: true }).eq("id", fx.published);
  assert.equal(pubErr, null, `publicar fixture: ${pubErr?.message}`);

  const { error: costErr } = await A.client.rpc("admin_set_variant_cost", { p_variant_id: fx.variant, p_cost_cents: 19000 });
  assert.equal(costErr, null, costErr?.message);
});

after(async () => {
  if (!A) return;
  await A.client.from("products").update({ published: false }).in("id", [fx.published].filter(Boolean));
  await A.client
    .from("products")
    .update({ status: "draft" })
    .in("id", [fx.published, fx.activeUnpublished].filter(Boolean));
  await A.client.from("products").delete().in("id", [fx.draft, fx.activeUnpublished, fx.published].filter(Boolean));
});

// -----------------------------------------------------------------------------
describe("Registro público", () => {
  test("no existe registro abierto (Allow new users to sign up = desactivado)", async () => {
    const client = createClient(url, publishableKey, opts);
    const res = await client.auth.signUp({ email: `intruso-${tag.toLowerCase()}@mor-commerce.test`, password: `${randomUUID()}Aa1!` });
    assert.ok(res.error, "signUp debía rechazarse: desactiva el registro público en el Dashboard (Auth → Sign In / Providers)");
    assert.equal(res.error.code, "signup_disabled", `motivo inesperado: ${res.error.code} ${res.error.message}`);
  });
});

describe("Sin sesión (anon)", () => {
  test("ve productos publicados", async () => {
    const { data, error } = await anon.from("products").select("id").eq("id", fx.published);
    assert.equal(error, null);
    assert.equal(data.length, 1);
  });
  test("no ve borradores ni productos activos sin publicar", async () => {
    assertDeniedOrEmpty(await anon.from("products").select("id").in("id", [fx.draft, fx.activeUnpublished]), "borradores");
  });
  test("no ve perfiles, ubicaciones ni asignaciones", async () => {
    assertDeniedOrEmpty(await anon.from("profiles").select("*"), "profiles");
    assertDeniedOrEmpty(await anon.from("locations").select("*"), "locations");
    assertDeniedOrEmpty(await anon.from("user_locations").select("*"), "user_locations");
  });
  test("no obtiene costos", async () => {
    assertError(await anon.rpc("admin_list_variant_costs"), "rpc costos");
    assertError(await anon.schema("private").from("variant_costs").select("*"), "esquema private");
  });
  test("no puede escribir catálogo", async () => {
    assertError(await anon.from("products").insert({ name: "x", slug: `x-${tag.toLowerCase()}`, category_id: randomUUID() }), "insert");
  });
});

describe("Vendedor Puebla (seller)", () => {
  test("ve productos activos (publicados o no) pero no borradores", async () => {
    const { data, error } = await SE.client.from("products").select("id").in("id", [fx.draft, fx.activeUnpublished, fx.published]);
    assert.equal(error, null);
    assert.deepEqual(new Set(data.map((r) => r.id)), new Set([fx.activeUnpublished, fx.published]));
  });
  test("no obtiene costos ni margen", async () => {
    assertError(await SE.client.rpc("admin_list_variant_costs"), "rpc costos", "42501");
    assertError(await SE.client.schema("private").from("variant_costs").select("*"), "esquema private");
  });
  test("solo ve su propio perfil", async () => {
    const { data, error } = await SE.client.from("profiles").select("id");
    assert.equal(error, null);
    assert.deepEqual(data.map((r) => r.id), [SE.userId]);
  });
  test("solo ve Puebla; Xalapa no existe para él", async () => {
    const { data } = await SE.client.from("locations").select("code");
    assert.deepEqual(data.map((r) => r.code), ["PUE"]);
    assertDeniedOrEmpty(await SE.client.from("locations").select("id").eq("code", "XAL"), "Xalapa");
  });
  test("no accede a administración", async () => {
    assertError(await SE.client.rpc("admin_update_profile", { p_user_id: OP.userId, p_display_name: "x", p_role: "seller", p_active: false }), "admin_update_profile", "42501");
    assertError(await SE.client.rpc("admin_set_user_locations", { p_user_id: SE.userId, p_location_ids: [] }), "admin_set_user_locations", "42501");
  });
});

describe("Operación Poza Rica (operation)", () => {
  test("ve catálogo activo y solo su ubicación", async () => {
    const { data: prods } = await OP.client.from("products").select("id").in("id", [fx.activeUnpublished, fx.published]);
    assert.equal(prods.length, 2);
    const { data: locs } = await OP.client.from("locations").select("code");
    assert.deepEqual(locs.map((r) => r.code), ["PZR"]);
  });
  test("no obtiene costos ni margen", async () => {
    assertError(await OP.client.rpc("admin_list_variant_costs"), "rpc costos", "42501");
  });
  test("no administra roles", async () => {
    assertError(await OP.client.rpc("admin_update_profile", { p_user_id: SE.userId, p_display_name: "x", p_role: "admin", p_active: true }), "admin_update_profile", "42501");
  });
  test("gestiona catálogo: ve también borradores (alta de catálogo desde el local)", async () => {
    const { data } = await OP.client.from("products").select("id").eq("id", fx.draft);
    assert.equal(data.length, 1);
  });
  test("no gestiona categorías ni borra productos (solo admin)", async () => {
    assertDeniedOrEmpty(await OP.client.from("categories").update({ name: "hack" }).eq("id", fx.categoryId).select("id"), "categorías");
    assertDeniedOrEmpty(await OP.client.from("products").delete().eq("id", fx.draft).select("id"), "borrar borrador");
  });
});

describe("Escalamiento de privilegios (seller y operation)", () => {
  for (const [label, who] of [["seller", () => SE], ["operation", () => OP]]) {
    test(`${label} no cambia su rol ni se activa/desactiva`, async () => {
      const u = who();
      assertDeniedOrEmpty(await u.client.from("profiles").update({ role: "admin" }).eq("id", u.userId).select("id"), "role");
      assertDeniedOrEmpty(await u.client.from("profiles").update({ active: true }).eq("id", u.userId).select("id"), "active");
      assertError(await u.client.rpc("admin_update_profile", { p_user_id: u.userId, p_display_name: "x", p_role: "admin", p_active: true }), "rpc self", "42501");
      const { data } = await A.client.from("profiles").select("role").eq("id", u.userId).single();
      assert.equal(data.role, label, "el rol no debe haber cambiado");
    });
    test(`${label} no se asigna otra ubicación`, async () => {
      const u = who();
      const { data: xal } = await A.client.from("locations").select("id").eq("code", "XAL").single();
      assertError(await u.client.from("user_locations").insert({ user_id: u.userId, location_id: xal.id }), "insert user_locations");
      assertError(await u.client.rpc("admin_set_user_locations", { p_user_id: u.userId, p_location_ids: [xal.id] }), "rpc ubicaciones", "42501");
    });
    test(`${label} no escribe campos protegidos`, async () => {
      const u = who();
      assertError(await u.client.from("profiles").insert({ id: randomUUID(), display_name: "x", role: "admin", active: true }), "insert profile");
      assertError(await u.client.from("locations").insert({ code: "HCK", name: "hack" }), "insert ubicación");
    });
  }
  test("seller no escribe catálogo (categoría válida: el rechazo es de RLS, no de la FK)", async () => {
    const res = await SE.client
      .from("products")
      .insert({ name: "x", slug: `x2-${tag.toLowerCase()}`, category_id: fx.categoryId });
    assertError(res, "insert producto", "42501");
    assertDeniedOrEmpty(await SE.client.from("products").update({ name: "hack" }).eq("id", fx.published).select("id"), "update producto");
    assertDeniedOrEmpty(await SE.client.from("product_variants").update({ price_cents: 1 }).eq("product_id", fx.published).select("id"), "update variante");
  });
  test("seller no sube archivos a Storage", async () => {
    const res = await SE.client.storage.from("product-images").upload(`tests/hack-${tag}.txt`, new Blob(["x"], { type: "image/png" }));
    assert.ok(res.error, "la subida debía rechazarse");
  });
});

describe("Usuario inactivo", () => {
  test("no ve datos internos aunque su cuenta Auth exista", async () => {
    assertDeniedOrEmpty(await IN.client.from("products").select("id").eq("id", fx.activeUnpublished), "producto interno");
    assertDeniedOrEmpty(await IN.client.from("locations").select("id"), "ubicaciones");
    assertError(await IN.client.rpc("admin_list_variant_costs"), "costos", "42501");
  });
});

describe("Administrador", () => {
  test("ve perfiles, asignaciones y todas las ubicaciones", async () => {
    const { data: profiles } = await A.client.from("profiles").select("id");
    assert.ok(profiles.length >= 4);
    const { data: locs } = await A.client.from("locations").select("code").order("code");
    assert.deepEqual(locs.map((r) => r.code), ["PUE", "PZR", "XAL"]);
    const { data: ul } = await A.client.from("user_locations").select("user_id");
    assert.ok(ul.length >= 4);
  });
  test("consulta costos mediante RPC", async () => {
    const { data, error } = await A.client.rpc("admin_list_variant_costs");
    assert.equal(error, null);
    assert.ok(data.some((r) => r.variant_id === fx.variant && Number(r.cost_cents) === 19000));
  });
  test("administra perfiles mediante RPC, pero no puede retirarse admin a sí mismo", async () => {
    const { error } = await A.client.rpc("admin_update_profile", { p_user_id: SE.userId, p_display_name: "Vendedor Puebla (test)", p_role: "seller", p_active: true });
    assert.equal(error, null, error?.message);
    assertError(await A.client.rpc("admin_update_profile", { p_user_id: A.userId, p_display_name: "Kunio (test)", p_role: "seller", p_active: true }), "auto-degradación", "42501");
  });
});

describe("Reglas de catálogo en base de datos", () => {
  test("no se publica sin imagen principal", async () => {
    assertError(await A.client.from("products").update({ published: true }).eq("id", fx.activeUnpublished), "publicar sin imagen", "23514");
  });
  test("no se publica un borrador", async () => {
    assertError(await A.client.from("products").update({ published: true }).eq("id", fx.draft), "publicar borrador", "23514");
  });
  test("SKU único", async () => {
    assertError(await A.client.from("product_variants").insert({ product_id: fx.draft, sku: `TEST-${tag}-G-T7` }), "SKU duplicado", "23505");
  });
  test("precio $0 no es válido (null = por confirmar)", async () => {
    assertError(await A.client.from("product_variants").insert({ product_id: fx.draft, sku: `TEST-${tag}-ZERO`, price_cents: 0 }), "precio 0", "23514");
  });
  test("producto publicado no pierde su imagen principal", async () => {
    const { data: img } = await A.client.from("product_images").select("id").eq("product_id", fx.published).single();
    assertError(await A.client.from("product_images").delete().eq("id", img.id), "borrar imagen principal", "23514");
  });
});

// Después de la limpieza propia de la suite (los hooks after corren en orden).
after(() => guard.verify());
