import type { Metadata } from "next";
import { guardPanelPage } from "@/lib/auth/session";
import { DashboardView } from "@/components/panel/views/dashboard-view";
import { PanelCatalogScope } from "@/components/panel/panel-context";
import { dataSource } from "@/config/demo";
import { getLiveCatalogSnapshot } from "@/lib/data/operations-live";

export const metadata: Metadata = { title: { absolute: "Inicio · Panel MÓR" } };

export default async function Page() {
  await guardPanelPage();
  if (dataSource !== "supabase") return <DashboardView />;
  // Solo esta página usa el catálogo: se carga aquí (no en el layout).
  const catalog = await getLiveCatalogSnapshot();
  return (
    <PanelCatalogScope catalog={catalog}>
      <DashboardView />
    </PanelCatalogScope>
  );
}
