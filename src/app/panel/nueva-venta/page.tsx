import type { Metadata } from "next";
import { PosScreen } from "@/components/panel/pos/pos-screen";

export const metadata: Metadata = { title: "Nueva venta" };

export default function Page() {
  return <PosScreen />;
}
