import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { dataSource } from "@/config/demo";
import { redirect } from "next/navigation";
import { getActiveLocations, listSuppliers } from "@/lib/data/purchasing";
import { PurchaseHeaderForm } from "@/components/panel/purchasing/purchase-order-editor";
import { PageHeader, Surface } from "@/components/panel/ui";
import { createPurchaseOrder } from "@/lib/purchasing/actions";

export const metadata: Metadata = { title: "Nueva compra" };

export default async function Page() {
  if (dataSource !== "supabase") redirect("/panel/compras");
  await requireAdmin();
  const [suppliers, locations] = await Promise.all([listSuppliers(), getActiveLocations()]);
  const active = suppliers.filter((s) => s.active);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());

  return (
    <>
      <Link href="/panel/compras" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-wine hover:underline">
        <ArrowLeft aria-hidden className="size-4" /> Compras
      </Link>
      <PageHeader title="Nueva compra" description="Se guarda como borrador; después agregas los SKU y confirmas el pedido." />
      <Surface>
        {active.length === 0 ? (
          <p className="text-sm text-ink/70">
            Primero crea un proveedor en{" "}
            <Link href="/panel/proveedores" className="text-wine hover:underline">
              Proveedores
            </Link>
            .
          </p>
        ) : (
          <PurchaseHeaderForm
            action={createPurchaseOrder}
            suppliers={active.map((s) => ({ id: s.id, name: s.name }))}
            locations={locations}
            defaults={{ currency: "MXN", order_date: today, destination_id: locations.find((l) => l.code === "PZR")?.id ?? locations[0]?.id }}
            submitLabel="Crear borrador"
          />
        )}
      </Surface>
    </>
  );
}
