import type { Metadata } from "next";
import { guardPanelPage } from "@/lib/auth/session";
import { ProductsView } from "@/components/panel/views/products-view";

export const metadata: Metadata = { title: "Productos" };

export default async function Page() {
  await guardPanelPage();
  return <ProductsView />;
}
