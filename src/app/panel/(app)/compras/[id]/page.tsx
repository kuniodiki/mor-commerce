import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { dataSource } from "@/config/demo";
import { requireAdmin } from "@/lib/auth/session";
import { getActiveLocations, getPurchasableVariants, getPurchaseOrder, listSuppliers } from "@/lib/data/purchasing";
import { PurchaseOrderEditor } from "@/components/panel/purchasing/purchase-order-editor";
import { PageHeader } from "@/components/panel/ui";

export const metadata: Metadata = { title: "Compra" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Detalle de compra (solo admin): incluye costos calculados en la base. */
export default async function Page({ params }: PageProps<"/panel/compras/[id]">) {
  if (dataSource !== "supabase") redirect("/panel/compras");
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  // Detalle y listas auxiliares del borrador en paralelo (son independientes).
  // Las auxiliares solo se usan si la orden es borrador; para otras órdenes se descartan.
  const [order, variants, suppliers, locations] = await Promise.all([
    getPurchaseOrder(id),
    getPurchasableVariants(),
    listSuppliers(),
    getActiveLocations(),
  ]);
  if (!order) notFound();
  const isDraft = order.status === "draft";

  return (
    <>
      <Link href="/panel/compras" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-wine hover:underline">
        <ArrowLeft aria-hidden className="size-4" /> Compras
      </Link>
      <PageHeader title={`Compra ${order.folio}`} description={`${order.supplier.name} · ${order.destination.name}`} />
      <PurchaseOrderEditor
        order={order}
        variants={isDraft ? variants : []}
        suppliers={isDraft ? suppliers.filter((s) => s.active || s.id === order.supplier.id).map((s) => ({ id: s.id, name: s.name })) : []}
        locations={isDraft ? locations : []}
      />
    </>
  );
}
