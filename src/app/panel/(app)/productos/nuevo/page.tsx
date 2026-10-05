import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProductForm } from "@/components/panel/catalog/product-form";
import { PageHeader, Surface } from "@/components/panel/ui";
import { isSupabaseMode } from "@/config/demo";
import { requireCatalogManager } from "@/lib/auth/session";
import { createProduct } from "@/lib/catalog/admin-actions";
import { getCatalogOptions } from "@/lib/data/catalog-admin";

export const metadata: Metadata = { title: "Nuevo producto" };

export default async function NewProductPage() {
  if (!isSupabaseMode) redirect("/panel/productos");
  await requireCatalogManager();
  const { categories, collections } = await getCatalogOptions();

  return (
    <>
      <Link href="/panel/productos" className="text-xs text-ink/55 hover:text-ink">
        ← Productos
      </Link>
      <PageHeader title="Nuevo producto" description="Se crea como borrador sin publicar. Después agregas variantes y fotografías." />
      <Surface>
        <ProductForm action={createProduct} categories={categories} collections={collections} submitLabel="Crear borrador" />
      </Surface>
    </>
  );
}
