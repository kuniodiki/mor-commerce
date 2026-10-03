import type { Metadata } from "next";
import { guardPanelPage } from "@/lib/auth/session";
import { PosScreen } from "@/components/panel/pos/pos-screen";

export const metadata: Metadata = { title: "Nueva venta" };

export default async function Page() {
  await guardPanelPage();
  return <PosScreen />;
}
