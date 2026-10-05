/**
 * `operation` gestiona el catálogo (llamadas DIRECTAS a Supabase con su sesión).
 * Recorre el alta completa de un producto y verifica que costos, usuarios,
 * roles, ubicaciones, borrados y el bucket privado siguen fuera de su alcance.
 *
 * Uso: npm run test:rls
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { loadDevEnv } from "../../scripts/dev/env.mjs";
import { createRealDataGuard } from "../helpers/real-data-guard.mjs";

const { url, publishableKey } = loadDevEnv({ requireTestUsers: true });
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const BUCKET = "product-images";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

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
const tag = randomUUID().slice(0, 8).toLowerCase();
let A, OP, SE;
let productId, variantId, categoryId, xalId;
const imageIds = [];
const paths = [];

// Salvaguarda: lo que existía antes de la suite debe seguir existiendo después.
const guard = createRealDataGuard(loadDevEnv({ requireSecret: true }));
before(() => guard.snapshot());

before(async () => {
  [A, OP, SE] = await Promise.all(["ADMIN", "OPERATION", "SELLER"].map(signedIn));
  categoryId = (await OP.client.from("categories").select("id").eq("slug", "collares").single()).data.id;
  xalId = (await A.client.from("locations").select("id").eq("code", "XAL").single()).data.id;
});

after(async () => {
  if (productId) {
    await A.client.from("products").update({ published: false }).eq("id", productId);
    await A.client.from("products").update({ status: "draft" }).eq("id", productId);
    await A.client.from("products").delete().eq("id", productId);
  }
  if (paths.length) await A.client.storage.from(BUCKET).remove(paths);
});

describe("Operation gestiona el catálogo", () => {
  test("crea producto (borrador)", async () => {
    const { data, error } = await OP.client
      .from("products")
      .insert({ name: `Operación Test ${tag}`, slug: `operacion-test-${tag}`, category_id: categoryId })
      .select("id, status, published")
      .single();
    assert.equal(error, null, error?.message);
    assert.equal(data.status, "draft");
    assert.equal(data.published, false);
    productId = data.id;
  });

  test("lista productos, incluidos borradores", async () => {
    const { data, error } = await OP.client.from("products").select("id").eq("id", productId);
    assert.equal(error, null);
    assert.equal(data.length, 1);
  });

  test("edita producto", async () => {
    const { data, error } = await OP.client
      .from("products")
      .update({ description: "Descripción de prueba", measurements: "45 cm" })
      .eq("id", productId)
      .select("measurements")
      .single();
    assert.equal(error, null, error?.message);
    assert.equal(data.measurements, "45 cm");
  });

  test("crea variante con SKU y precio en centavos", async () => {
    const { data, error } = await OP.client
      .from("product_variants")
      .insert({ product_id: productId, sku: `OPT-${tag.toUpperCase()}-G`, finish: "Tono dorado", price_cents: 59900 })
      .select("id")
      .single();
    assert.equal(error, null, error?.message);
    variantId = data.id;
  });

  test("modifica precio; $0 sigue rechazado y el SKU sigue siendo único", async () => {
    const ok = await OP.client.from("product_variants").update({ price_cents: 64900 }).eq("id", variantId).select("price_cents").single();
    assert.equal(ok.error, null, ok.error?.message);
    assert.equal(Number(ok.data.price_cents), 64900);
    const zero = await OP.client.from("product_variants").update({ price_cents: 0 }).eq("id", variantId);
    assert.equal(zero.error?.code, "23514");
    const dup = await OP.client.from("product_variants").insert({ product_id: productId, sku: `OPT-${tag.toUpperCase()}-G` });
    assert.equal(dup.error?.code, "23505");
  });

  test("sube fotografías al bucket de catálogo", async () => {
    for (let i = 0; i < 2; i++) {
      const path = `${productId}/${randomUUID()}.png`;
      const up = await OP.client.storage.from(BUCKET).upload(path, PNG, { contentType: "image/png" });
      assert.equal(up.error, null, up.error?.message);
      paths.push(path);
      const { data, error } = await OP.client
        .from("product_images")
        .insert({ product_id: productId, storage_path: path, alt: `foto ${i}`, sort_order: i, is_primary: i === 0 })
        .select("id")
        .single();
      assert.equal(error, null, error?.message);
      imageIds.push(data.id);
    }
  });

  test("define imagen principal (RPC catalog_set_primary_image)", async () => {
    assert.equal((await OP.client.rpc("catalog_set_primary_image", { p_image_id: imageIds[1] })).error, null);
    const { data } = await OP.client.from("product_images").select("id").eq("product_id", productId).eq("is_primary", true);
    assert.deepEqual(data.map((r) => r.id), [imageIds[1]]);
  });

  test("reordena fotografías (RPC catalog_reorder_product_images)", async () => {
    const { error } = await OP.client.rpc("catalog_reorder_product_images", {
      p_product_id: productId,
      p_image_ids: [imageIds[1], imageIds[0]],
    });
    assert.equal(error, null, error?.message);
    const { data } = await OP.client.from("product_images").select("id").eq("product_id", productId).order("sort_order");
    assert.deepEqual(data.map((r) => r.id), [imageIds[1], imageIds[0]]);
  });

  test("activa el producto", async () => {
    const { error } = await OP.client.from("products").update({ status: "active" }).eq("id", productId);
    assert.equal(error, null, error?.message);
  });

  test("publica si cumple las reglas, y la web pública lo ve", async () => {
    const { data, error } = await OP.client.from("products").update({ published: true }).eq("id", productId).select("published").single();
    assert.equal(error, null, error?.message);
    assert.equal(data.published, true);
    const pub = await anon.from("products").select("id").eq("id", productId);
    assert.equal(pub.data.length, 1);
  });

  test("las reglas de publicación siguen en la base: no puede quitar el último precio de un publicado", async () => {
    const res = await OP.client.from("product_variants").update({ price_cents: null }).eq("id", variantId);
    assert.equal(res.error?.code, "23514");
  });

  test("despublica", async () => {
    const { error } = await OP.client.from("products").update({ published: false }).eq("id", productId);
    assert.equal(error, null, error?.message);
    const pub = await anon.from("products").select("id").eq("id", productId);
    assert.equal(pub.data.length, 0);
  });

  test("elimina una fotografía (fila y archivo)", async () => {
    const del = await OP.client.from("product_images").delete().eq("id", imageIds[0]).select("id");
    assert.equal(del.error, null, del.error?.message);
    assert.equal(del.data.length, 1);
    const rm = await OP.client.storage.from(BUCKET).remove([paths[0]]);
    assert.equal(rm.error, null, rm.error?.message);
  });

  test("archiva (desactiva) el producto", async () => {
    const { error } = await OP.client.from("products").update({ status: "archived" }).eq("id", productId);
    assert.equal(error, null, error?.message);
  });
});

describe("Operation: sigue sin acceso a lo administrativo", () => {
  test("NO consulta ni modifica costos", async () => {
    assert.equal((await OP.client.rpc("admin_list_variant_costs")).error?.code, "42501");
    assert.equal((await OP.client.rpc("admin_set_variant_cost", { p_variant_id: variantId, p_cost_cents: 100 })).error?.code, "42501");
    assert.ok((await OP.client.schema("private").from("variant_costs").select("*")).error, "esquema private");
  });

  test("NO gestiona usuarios ni invita", async () => {
    assert.equal((await OP.client.rpc("admin_list_users")).error?.code, "42501");
    assert.equal(
      (
        await OP.client.rpc("admin_provision_invited_user", {
          p_user_id: SE.userId,
          p_display_name: "x",
          p_role: "seller",
          p_location_ids: [xalId],
        })
      ).error?.code,
      "42501",
    );
    assert.ok((await OP.client.auth.admin.inviteUserByEmail(`ataque.op.${tag}@mor-commerce.test`)).error);
  });

  test("NO cambia roles", async () => {
    const r = await OP.client.rpc("admin_update_user_access", {
      p_user_id: SE.userId,
      p_role: "operation",
      p_active: true,
      p_location_ids: [xalId],
    });
    assert.equal(r.error?.code, "42501");
    const self = await OP.client.from("profiles").update({ role: "admin" }).eq("id", OP.userId).select("id");
    assert.ok(self.error || self.data.length === 0);
  });

  test("NO modifica ubicaciones ni asignaciones", async () => {
    assert.equal((await OP.client.rpc("admin_set_user_locations", { p_user_id: OP.userId, p_location_ids: [xalId] })).error?.code, "42501");
    const upd = await OP.client.from("locations").update({ name: "hack" }).eq("id", xalId).select("id");
    assert.ok(upd.error || upd.data.length === 0);
  });

  test("NO borra productos ni variantes, ni gestiona categorías/colecciones (solo admin)", async () => {
    const v = await OP.client.from("product_variants").delete().eq("id", variantId).select("id");
    assert.ok(v.error || v.data.length === 0, "borrar variante");
    const c = await OP.client.from("categories").insert({ slug: `hack-${tag}`, name: "hack" });
    assert.ok(c.error, "crear categoría");
    const col = await OP.client.from("collections").insert({ slug: `hack-${tag}`, name: "hack" });
    assert.ok(col.error, "crear colección");
  });

  test("NO usa el bucket privado", async () => {
    const up = await OP.client.storage.from("private-files").upload(`hack-${tag}.txt`, new Blob(["x"]));
    assert.ok(up.error, "private-files debe rechazarse");
  });

  test("las RPC antiguas admin_* siguen siendo solo de admin", async () => {
    assert.equal((await OP.client.rpc("admin_set_primary_image", { p_image_id: imageIds[1] })).error?.code, "42501");
  });
});

describe("Seller y admin", () => {
  test("seller no usa las RPC de catálogo ni escribe catálogo", async () => {
    assert.equal((await SE.client.rpc("catalog_set_primary_image", { p_image_id: imageIds[1] })).error?.code, "42501");
    const ins = await SE.client.from("products").insert({ name: "x", slug: `se-${tag}`, category_id: categoryId });
    assert.equal(ins.error?.code, "42501");
    const up = await SE.client.storage.from(BUCKET).upload(`${productId}/hack-${tag}.png`, PNG, { contentType: "image/png" });
    assert.ok(up.error);
  });

  test("admin conserva las RPC antiguas y las nuevas", async () => {
    assert.equal((await A.client.rpc("admin_set_primary_image", { p_image_id: imageIds[1] })).error, null);
    assert.equal((await A.client.rpc("catalog_set_primary_image", { p_image_id: imageIds[1] })).error, null);
    assert.equal((await A.client.rpc("admin_list_variant_costs")).error, null);
  });
});

// Después de la limpieza propia de la suite (los hooks after corren en orden).
after(() => guard.verify());
