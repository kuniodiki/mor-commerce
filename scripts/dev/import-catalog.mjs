/**
 * Alta inicial del catálogo desde carga-inicial/catalogo.json.
 *
 * Crea SIEMPRE borradores sin publicar: producto + una variante con precio
 * público + foto principal. No captura costos ni inventario. Solo inserta:
 * si el código, slug o SKU ya existe, omite la pieza y no modifica nada
 * (así una corrida interrumpida se puede repetir).
 *
 * Uso (sin --apply solo muestra lo que haría):
 *   node --experimental-websocket scripts/dev/import-catalog.mjs [--apply]
 */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { fail, loadDevEnv } from "./env.mjs";

const apply = process.argv.includes("--apply");
const { url, secretKey } = loadDevEnv({ requireSecret: true });
const db = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
const BUCKET = "product-images";
const base = resolve(process.cwd(), "carga-inicial");
const items = JSON.parse(readFileSync(resolve(base, "catalogo.json"), "utf8"));

const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};

const [categories, products, variants] = await Promise.all([
  db.from("categories").select("id, slug"),
  db.from("products").select("code, slug, name, status"),
  db.from("product_variants").select("sku"),
]).then((r) => r.map((x, i) => must(x, ["categorías", "productos", "variantes"][i])));

console.log("Ya existen:", products.map((p) => `${p.code ?? "—"} ${p.name} [${p.status}]`).join(" · ") || "ninguno");
const categoryId = new Map(categories.map((c) => [c.slug, c.id]));
const codes = new Set(products.map((p) => p.code));
const slugs = new Set(products.map((p) => p.slug));
const skus = new Set(variants.map((v) => v.sku));

const pending = [];
for (const item of items) {
  if (!categoryId.has(item.category)) fail(`Categoría inexistente: ${item.category}`);
  if (!Number.isInteger(item.price_mxn) || item.price_mxn <= 0) fail(`Precio inválido: ${item.sku}`);
  if (codes.has(item.code) || slugs.has(item.slug) || skus.has(item.sku)) console.log(`Omitido (ya existe): ${item.sku} ${item.name}`);
  else pending.push({ ...item, bytes: readFileSync(resolve(base, "separadas", item.file)) });
}
console.log(`Por crear: ${pending.length} de ${items.length}`);
if (!apply) {
  console.log("Simulación: no se escribió nada. Agrega --apply para crear los borradores.");
  process.exit(0);
}

async function createItem(item) {
  const product = must(
    await db
      .from("products")
      .insert({
        code: item.code,
        name: item.name,
        slug: item.slug,
        category_id: categoryId.get(item.category),
        finish: item.finish,
        unit: item.unit,
        status: "draft",
        published: false,
      })
      .select("id")
      .single(),
    "producto",
  );
  const path = `${product.id}/${randomUUID()}.jpg`;
  try {
    must(
      await db.from("product_variants").insert({
        product_id: product.id,
        sku: item.sku,
        finish: item.finish,
        price_cents: item.price_mxn * 100,
      }),
      "variante",
    );
    must(await db.storage.from(BUCKET).upload(path, item.bytes, { contentType: "image/jpeg", upsert: false }), "foto");
    must(
      await db.from("product_images").insert({ product_id: product.id, storage_path: path, alt: item.name, is_primary: true }),
      "registro de foto",
    );
  } catch (error) {
    // Deshace solo la pieza creada en esta llamada, por ID exacto.
    await db.storage.from(BUCKET).remove([path]);
    const { error: undo } = await db.from("products").delete().eq("id", product.id);
    throw new Error(`${error.message}${undo ? ` (no se pudo deshacer ${product.id}: ${undo.message})` : ""}`);
  }
}

const failures = [];
let created = 0;
for (let i = 0; i < pending.length; i += 4) {
  await Promise.all(
    pending.slice(i, i + 4).map(async (item) => {
      try {
        await createItem(item);
        created++;
      } catch (error) {
        failures.push(`${item.sku} ${item.name}: ${error.message}`);
      }
    }),
  );
}
console.log(`Creados: ${created}. Con error: ${failures.length}`);
if (failures.length) fail(failures.join("\n"));
