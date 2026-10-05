import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ProductEditor, ProductStatusBadges } from "@/components/panel/catalog/product-editor";
import { PageHeader } from "@/components/panel/ui";
import { isSupabaseMode } from "@/config/demo";
import { requireCatalogManager } from "@/lib/auth/session";
import { getAdminProduct, getCatalogOptions } from "@/lib/data/catalog-admin";

export const metadata: Metadata = { title: "Editar producto" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditProductPage(props: PageProps<"/panel/productos/[id]">) {
  if (!isSupabaseMode) redirect("/panel/productos");
  const session = await requireCatalogManager();

  const { id } = await props.params;
  if (!UUID.test(id)) notFound();

  const [detail, options] = await Promise.all([getAdminProduct(id), getCatalogOptions()]);
  if (!detail) notFound();

  return (
    <>
      <Link href="/panel/productos" className="text-xs text-ink/55 hover:text-ink">
        ← Productos
      </Link>
      <PageHeader
        title={detail.product.name}
        description={<ProductStatusBadges status={detail.product.status} published={detail.product.published} />}
      />
      <ProductEditor
        detail={detail}
        categories={options.categories}
        collections={options.collections}
        canDelete={session.dbRole === "admin"}
      />
    </>
  );
}
