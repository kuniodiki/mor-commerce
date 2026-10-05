/**
 * Fixture de compras para pruebas (Fase 3B): proveedores y órdenes propios de
 * esta ejecución. Se combina con createInventoryFixture (producto/variantes).
 *
 * cleanup() borra SOLO lo derivado de los IDs exactos registrados aquí, en
 * orden: líneas de corrección → correcciones → líneas de recepción →
 * recepciones → líneas de orden (su costo privado cae en cascada) → órdenes →
 * proveedores. Antes verifica que cada proveedor pertenece al namespace de la
 * ejecución y que nada existía antes de la suite (salvaguarda). Debe
 * ejecutarse ANTES de la limpieza del fixture de inventario (las líneas de
 * recepción referencian documentos de inventario).
 */
import assert from "node:assert/strict";

export function createPurchasingFixture({ guard, tag }) {
  const supplierPrefix = `ZZTEST ${tag}`;
  const suppliers = new Set();
  const orders = new Set();

  return {
    supplierPrefix,
    suppliers,
    orders,
    trackSupplier(id) {
      if (id) suppliers.add(id);
      return id;
    },
    trackOrder(id) {
      if (id) orders.add(id);
      return id;
    },
    async cleanup() {
      const { service } = guard;
      const skipped = [];

      const ownSuppliers = suppliers.size
        ? (await service.from("suppliers").select("id, name").in("id", [...suppliers])).data.filter(
            (s) => s.name.startsWith(supplierPrefix) && !guard.existed("suppliers", s.id),
          )
        : [];
      const ownSupplierIds = new Set(ownSuppliers.map((s) => s.id));
      for (const id of suppliers) if (!ownSupplierIds.has(id)) skipped.push(`proveedor ${id}`);

      const ownOrders = orders.size
        ? (await service.from("purchase_orders").select("id, supplier_id").in("id", [...orders])).data.filter(
            (o) => ownSupplierIds.has(o.supplier_id) && !guard.existed("purchaseOrders", o.id),
          )
        : [];
      const orderIds = ownOrders.map((o) => o.id);
      for (const id of orders) if (!orderIds.includes(id)) skipped.push(`orden ${id}`);

      if (orderIds.length) {
        const receipts = (await service.from("purchase_receipts").select("id").in("purchase_order_id", orderIds)).data
          .map((r) => r.id)
          .filter((id) => !guard.existed("receipts", id));
        const corrections = receipts.length
          ? (await service.from("purchase_receipt_corrections").select("id").in("purchase_receipt_id", receipts)).data
              .map((c) => c.id)
              .filter((id) => !guard.existed("corrections", id))
          : [];
        const del = async (table, column, values) => {
          if (!values.length) return;
          const res = await service.from(table).delete().in(column, values);
          assert.equal(res.error, null, `${table}: ${res.error?.message}`);
        };
        await del("purchase_receipt_correction_items", "correction_id", corrections);
        await del("purchase_receipt_corrections", "id", corrections);
        await del("purchase_receipt_items", "purchase_receipt_id", receipts);
        await del("purchase_receipts", "id", receipts);
        const items = (await service.from("purchase_order_items").select("id").in("purchase_order_id", orderIds)).data
          .map((i) => i.id)
          .filter((id) => !guard.existed("purchaseItems", id));
        await del("purchase_order_items", "id", items);
        await del("purchase_orders", "id", orderIds);
      }
      if (ownSupplierIds.size) {
        const res = await service.from("suppliers").delete().in("id", [...ownSupplierIds]);
        assert.equal(res.error, null, res.error?.message);
      }
      if (skipped.length) console.warn(`⚠ No se borraron (no demostrables como propios): ${skipped.join(", ")}`);
    },
  };
}
