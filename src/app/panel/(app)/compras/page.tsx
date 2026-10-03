import type { Metadata } from "next";
import { guardPanelPage } from "@/lib/auth/session";
import { PurchasesView } from "@/components/panel/views/purchases-view";

export const metadata: Metadata = { title: "Compras" };

export default async function Page() {
  await guardPanelPage();
  return <PurchasesView />;
}
