import type { Metadata } from "next";
import { guardPanelPage } from "@/lib/auth/session";
import { DashboardView } from "@/components/panel/views/dashboard-view";

export const metadata: Metadata = { title: { absolute: "Inicio · Panel MÓR" } };

export default async function Page() {
  await guardPanelPage();
  return <DashboardView />;
}
