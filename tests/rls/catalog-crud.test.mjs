/**
 * Integración del CRUD de catálogo contra Supabase de DESARROLLO.
 * Recorre, como admin de prueba (publishable key + sesión), las mismas
 * operaciones que usan las Server Actions: borrador → variante → foto en
 * Storage → principal/orden (RPC atómicas) → activar → publicar → visible en
 * la web (anon) → despublicar → borrar. Verifica también que un vendedor no
 * pueda usar las RPC del editor ni subir/borrar fotos.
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

// PNG 1×1 válido (solo para probar la subida).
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
let A, SE;
let productId;
const paths = [];
const imageIds = [];

// Salvaguarda: lo que existía antes de la suite debe seguir existiendo después.
const guard = createRealDataGuard(loadDevEnv({ requireSecret: true }));
before(() => guard.snapshot());

before(async () => {
  [A, SE] = await Promise.all([signedIn("ADMIN"), signedIn("SELLER")]);
});

after(async () => {
  if (!productId) return;
  await A.client.from("products").update({ published: false }).eq("id", productId);
  await A.client.from("products").update({ status: "draft" }).eq("id", productId);
  await A.client.from("products").delete().eq("id", productId);
  if (paths.length) await A.client.storage.from(BUCKET).remove(paths);
});

describe("CRUD de catálogo (admin)", () => {
  test("crea un borrador sin publicar", async () => {
    const { data: cat } = await A.client.from("categories").select("id").eq("slug", "aretes").single();
    const { data, error } = await A.client
      .from("products")
      .insert({ name: `CRUD Test ${tag}`, slug: `crud-test-${tag}`, category_id: cat.id, unit: "pair" })
      .select("id, status, published")
      .single();
    assert.equal(error, null, error?.message);
    assert.equal(data.status, "draft");
    assert.equal(data.published, false);
    productId = data.id;
  });

  test("agrega variante con SKU y precio en centavos", async () => {
    const { error } = await A.client
      .from("product_variants")
      .insert({ product_id: productId, sku: `CRUD-${tag.toUpperCase()}-G`, finish: "Tono dorado", price_cents: 41050 });
    assert.equal(error, null, error?.message);
    const { data } = await A.client.from("product_variants").select("price_cents").eq("product_id", productId).single();
    assert.equal(Number(data.price_cents), 41050);
  });

  test("sube dos fotografías a Storage y registra sus filas", async () => {
    for (let i = 0; i < 2; i++) {
      const path = `${productId}/${randomUUID()}.png`;
      const up = await A.client.storage.from(BUCKET).upload(path, PNG, { contentType: "image/png" });
      assert.equal(up.error, null, up.error?.message);
      paths.push(path);
      const { data, error } = await A.client
        .from("product_images")
        .insert({ product_id: productId, storage_path: path, alt: `foto ${i}`, sort_order: i, is_primary: i === 0 })
        .select("id")
        .single();
      assert.equal(error, null, error?.message);
      imageIds.push(data.id);
    }
  });

  test("activa y publica cuando cumple requisitos", async () => {
    assert.equal((await A.client.from("products").update({ status: "active" }).eq("id", productId)).error, null);
    const { data, error } = await A.client
      .from("products")
      .update({ published: true })
      .eq("id", productId)
      .select("published, published_at")
      .single();
    assert.equal(error, null, error?.message);
    assert.equal(data.published, true);
    assert.ok(data.published_at);
  });

  test("cambia la imagen principal de un producto publicado en una sola transacción (RPC)", async () => {
    const { error } = await A.client.rpc("catalog_set_primary_image", { p_image_id: imageIds[1] });
    assert.equal(error, null, error?.message);
    const { data } = await A.client.from("product_images").select("id").eq("product_id", productId).eq("is_primary", true);
    assert.deepEqual(data.map((r) => r.id), [imageIds[1]]);
  });

  test("reordena fotografías (RPC)", async () => {
    const { error } = await A.client.rpc("catalog_reorder_product_images", {
      p_product_id: productId,
      p_image_ids: [imageIds[1], imageIds[0]],
    });
    assert.equal(error, null, error?.message);
    const { data } = await A.client.from("product_images").select("id").eq("product_id", productId).order("sort_order");
    assert.deepEqual(data.map((r) => r.id), [imageIds[1], imageIds[0]]);
  });

  test("la web pública (anon) ve el producto publicado con sus fotos y la URL pública responde", async () => {
    const { data, error } = await anon
      .from("products")
      .select("id, images:product_images(storage_path, is_primary), variants:product_variants(sku, price_cents)")
      .eq("id", productId)
      .single();
    assert.equal(error, null, error?.message);
    assert.equal(data.images.length, 2);
    assert.equal(data.variants.length, 1);
    const publicUrl = anon.storage.from(BUCKET).getPublicUrl(data.images[0].storage_path).data.publicUrl;
    const res = await fetch(publicUrl);
    assert.equal(res.status, 200);
  });

  test("no se puede quitar el precio a la única variante de un producto publicado", async () => {
    const res = await A.client.from("product_variants").update({ price_cents: null }).eq("product_id", productId);
    assert.ok(res.error);
    assert.equal(res.error.code, "23514");
  });

  test("despublicar lo retira de la web", async () => {
    assert.equal((await A.client.from("products").update({ published: false }).eq("id", productId)).error, null);
    const { data } = await anon.from("products").select("id").eq("id", productId);
    assert.equal(data.length, 0);
  });
});

describe("Editor de catálogo: vendedor sin acceso", () => {
  test("no usa las RPC del editor", async () => {
    const r1 = await SE.client.rpc("catalog_set_primary_image", { p_image_id: imageIds[0] });
    assert.equal(r1.error?.code, "42501");
    const r2 = await SE.client.rpc("catalog_reorder_product_images", { p_product_id: productId, p_image_ids: imageIds });
    assert.equal(r2.error?.code, "42501");
  });
  test("no borra fotografías ajenas en Storage", async () => {
    const { data } = await SE.client.storage.from(BUCKET).remove([paths[0]]);
    assert.equal((data ?? []).length, 0, "Storage no debe reportar archivos borrados");
    const res = await fetch(anon.storage.from(BUCKET).getPublicUrl(paths[0]).data.publicUrl);
    assert.equal(res.status, 200, "la fotografía debe seguir existiendo");
  });
});

// Después de la limpieza propia de la suite (los hooks after corren en orden).
after(() => guard.verify());
