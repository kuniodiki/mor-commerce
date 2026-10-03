import type { Metadata } from "next";
import { guardPanelPage } from "@/lib/auth/session";
import { SalesView } from "@/components/panel/views/sales-view";

export const metadata: Metadata = { title: "Ventas" };

export default async function Page() {
  await guardPanelPage();
  return <SalesView />;
}
