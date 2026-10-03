import type { Metadata } from "next";
import { SettingsView } from "@/components/panel/views/settings-view";

export const metadata: Metadata = { title: "Configuración" };

export default function Page() {
  return <SettingsView />;
}
