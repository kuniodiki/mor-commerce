import type { Metadata } from "next";
import { guardPanelPage } from "@/lib/auth/session";
import { TransfersView } from "@/components/panel/views/transfers-view";

export const metadata: Metadata = { title: "Transferencias" };

export default async function Page() {
  await guardPanelPage();
  return <TransfersView />;
}
