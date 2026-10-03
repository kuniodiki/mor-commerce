import type { Metadata } from "next";
import { guardPanelPage } from "@/lib/auth/session";
import { InventoryView } from "@/components/panel/views/inventory-view";

export const metadata: Metadata = { title: "Inventario" };

export default async function Page() {
  await guardPanelPage();
  return <InventoryView />;
}
