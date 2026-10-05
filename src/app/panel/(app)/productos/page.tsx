import type { Metadata } from "next";
import { guardPanelPage } from "@/lib/auth/session";
import { ProductsView } from "@/components/panel/views/products-view";
import { PanelCatalogScope } from "@/components/panel/panel-context";
import { dataSource } from "@/config/demo";
import { getLiveCatalogSnapshot } from "@/lib/data/operations-live";

export const metadata: Metadata = { title: "Productos" };

export default async function Page() {
  await guardPanelPage();
  if (dataSource !== "supabase") return <ProductsView />;
  // Solo esta página usa el catálogo: se carga aquí (no en el layout).
  const catalog = await getLiveCatalogSnapshot();
  return (
    <PanelCatalogScope catalog={catalog}>
      <ProductsView />
    </PanelCatalogScope>
  );
}
