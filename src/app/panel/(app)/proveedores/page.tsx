import type { Metadata } from "next";
import { dataSource } from "@/config/demo";
import { guardPanelPage, requireAdmin } from "@/lib/auth/session";
import { listSuppliers } from "@/lib/data/purchasing";
import { SupplierManager } from "@/components/panel/purchasing/supplier-manager";
import { PageHeader, PhasePending } from "@/components/panel/ui";

export const metadata: Metadata = { title: "Proveedores" };

/** Proveedores = tiendas/vendedores concretos (Fase 3B). Solo admin. */
export default async function Page() {
  if (dataSource !== "supabase") {
    await guardPanelPage();
    return <PhasePending title="Proveedores" phase="versión conectada a Supabase" />;
  }
  await requireAdmin();
  const suppliers = await listSuppliers();
  return (
    <>
      <PageHeader title="Proveedores" description="Tiendas y vendedores a los que MÓR compra" />
      <SupplierManager suppliers={suppliers} />
    </>
  );
}
