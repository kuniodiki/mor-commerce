/**
 * Fixture de inventario para pruebas: un producto borrador y sus variantes,
 * con slug y SKU propios de esta ejecución (etiqueta aleatoria).
 *
 * cleanup() borra SOLO los IDs exactos de este fixture, en orden
 * (balances → movimientos → documentos → producto), después de verificar que
 * cada registro pertenece a esta ejecución y que no existía antes de la suite
 * (salvaguarda de datos reales). Lo que no puede demostrarse como propio no se
 * borra: se reporta.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

export async function createInventoryFixture({ admin, guard, prefix, variantKeys, inactiveKeys = [] }) {
  const tag = randomUUID().slice(0, 8).toUpperCase();
  const slug = `${prefix}-${tag.toLowerCase()}`;
  const skuPrefix = `${prefix.replace(/[^a-z0-9]/gi, "").toUpperCase()}-${tag}-`;

  const categoryId = (await admin.from("categories").select("id").eq("slug", "collares").single()).data.id;
  const product = await admin
    .from("products")
    .insert({ name: `Inventario Test ${tag}`, slug, category_id: categoryId })
    .select("id")
    .single();
  assert.equal(product.error, null, product.error?.message);

  const variants = {};
  for (const k of variantKeys) {
    const res = await admin
      .from("product_variants")
      .insert({ product_id: product.data.id, sku: `${skuPrefix}${k}`, price_cents: 10000, active: !inactiveKeys.includes(k) })
      .select("id")
      .single();
    assert.equal(res.error, null, res.error?.message);
    variants[k] = res.data.id;
  }

  const fixture = {
    tag,
    slug,
    skuPrefix,
    productId: product.data.id,
    variants,
    /** Documentos devueltos por las RPC (registro explícito). */
    operations: new Set(),
    track(result) {
      const id = result?.data?.operation_id;
      if (id) fixture.operations.add(id);
      return result;
    },
    async cleanup(locationIds) {
      const { service } = guard;
      const skipped = [];

      const p = (await service.from("products").select("id, slug").eq("id", fixture.productId).maybeSingle()).data;
      if (!p || p.slug !== slug || guard.existed("products", p.id)) {
        console.warn("⚠ Limpieza omitida: el producto no pertenece a esta ejecución.");
        return;
      }
      const own = (
        await service.from("product_variants").select("id, sku, product_id").in("id", Object.values(variants))
      ).data.filter((r) => r.product_id === p.id && r.sku.startsWith(skuPrefix) && !guard.existed("variants", r.id));
      const ownIds = new Set(own.map((r) => r.id));

      // Documentos: los registrados + los de nuestras variantes (por si un resultado no se capturó).
      const ops = ownIds.size
        ? (await service.from("inventory_operations").select("id, variant_id").in("variant_id", [...ownIds])).data
        : [];
      const opIds = ops.filter((o) => ownIds.has(o.variant_id) && !guard.existed("operations", o.id)).map((o) => o.id);
      for (const id of fixture.operations) if (!opIds.includes(id)) skipped.push(`operación ${id}`);

      const movements = opIds.length
        ? (await service.from("inventory_movements").select("id, variant_id").in("operation_id", opIds)).data
        : [];
      const movementIds = movements.filter((m) => ownIds.has(m.variant_id) && !guard.existed("movements", m.id)).map((m) => m.id);

      for (const variantId of ownIds) {
        for (const loc of locationIds) {
          if (guard.existed("balances", `${variantId}:${loc}`)) continue;
          const del = await service.from("inventory_balances").delete().eq("variant_id", variantId).eq("location_id", loc);
          assert.equal(del.error, null, del.error?.message);
        }
      }
      if (movementIds.length) {
        const del = await service.from("inventory_movements").delete().in("id", movementIds);
        assert.equal(del.error, null, del.error?.message);
      }
      if (opIds.length) {
        const del = await service.from("inventory_operations").delete().in("id", opIds);
        assert.equal(del.error, null, del.error?.message);
      }
      const delProduct = await service.from("products").delete().eq("id", p.id).eq("slug", slug);
      assert.equal(delProduct.error, null, delProduct.error?.message);
      if (skipped.length) console.warn(`⚠ No se borraron (no demostrables como propios): ${skipped.join(", ")}`);
    },
  };
  return fixture;
}
