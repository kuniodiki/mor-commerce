import type { Metadata } from "next";
import { TransfersView } from "@/components/panel/views/transfers-view";

export const metadata: Metadata = { title: "Transferencias" };

export default function Page() {
  return <TransfersView />;
}
