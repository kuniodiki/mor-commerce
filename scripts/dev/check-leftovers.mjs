/**
 * Informe de SOLO LECTURA tras las pruebas: cuenta registros que parecen
 * temporales (namespaces de las suites) y resume lo existente. No borra nada
 * ni imprime correos.
 *
 * Uso: node --experimental-websocket scripts/dev/check-leftovers.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { loadDevEnv } from "./env.mjs";

const { url, secretKey } = loadDevEnv({ requireSecret: true });
const service = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

const count = async (table, build = (q) => q) => {
  const { count: n, error } = await build(service.from(table).select("*", { count: "exact", head: true }));
  if (error) throw new Error(`${table}: ${error.message}`);
  return n;
};

const products = (await service.from("products").select("name, slug, status")).data;
const users = (await service.auth.admin.listUsers({ perPage: 200 })).data.users;
const files = (await service.storage.from("product-images").list("", { limit: 1000 })).data;

console.log(
  JSON.stringify(
    {
      products: products.map((p) => `${p.name} [${p.status}]`),
      temporaryProducts: products.filter((p) => /test/i.test(p.slug)).length,
      productVariants: await count("product_variants"),
      productImages: await count("product_images"),
      storageTopLevelEntries: files.length,
      inventoryOperations: await count("inventory_operations"),
      inventoryMovements: await count("inventory_movements"),
      inventoryBalances: await count("inventory_balances"),
      suppliers: (await service.from("suppliers").select("name")).data.map((x) => x.name),
      temporarySuppliers: (await service.from("suppliers").select("name")).data.filter((x) => x.name.startsWith("ZZTEST")).length,
      purchaseOrders: await count("purchase_orders"),
      purchaseReceipts: await count("purchase_receipts"),
      receiptCorrections: await count("purchase_receipt_corrections"),
      authAccounts: users.length,
      testAccounts: users.filter((u) => u.email?.endsWith("@mor-commerce.test")).length,
    },
    null,
    2,
  ),
);
