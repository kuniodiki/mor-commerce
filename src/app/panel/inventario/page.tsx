import type { Metadata } from "next";
import { InventoryView } from "@/components/panel/views/inventory-view";

export const metadata: Metadata = { title: "Inventario" };

export default function Page() {
  return <InventoryView />;
}
