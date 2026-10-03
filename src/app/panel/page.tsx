import type { Metadata } from "next";
import { DashboardView } from "@/components/panel/views/dashboard-view";

export const metadata: Metadata = { title: { absolute: "Inicio · Panel MÓR" } };

export default function Page() {
  return <DashboardView />;
}
