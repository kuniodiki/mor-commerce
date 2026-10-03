import type { Metadata } from "next";
import { PurchasesView } from "@/components/panel/views/purchases-view";

export const metadata: Metadata = { title: "Compras" };

export default function Page() {
  return <PurchasesView />;
}
