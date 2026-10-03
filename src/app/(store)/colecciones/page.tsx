import type { Metadata } from "next";
import { ProductGrid } from "@/components/store/product-grid";
import { DemoBadge } from "@/components/ui/badge";
import { isDemoMode } from "@/config/demo";
import { ProductImage } from "@/components/ui/image-placeholder";
import { getPublishedCollections, getPublishedProducts } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Colecciones" };

export default async function CollectionsPage() {
  const collections = await getPublishedCollections();
  const groups = await Promise.all(
    collections.map(async (c) => ({ collection: c, products: await getPublishedProducts({ collectionId: c.id }) })),
  );

  return (
    <div className="pb-24">
      <header className="container-site grid gap-10 pt-12 md:grid-cols-12 md:pt-20">
        <div className="md:col-span-6 md:self-end">
          <p className="label-caps text-wine">Colecciones</p>
          <h1 className="mt-4 font-display text-6xl leading-none md:text-8xl">Selección MÓR</h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-ink/70">
            Las colecciones se publicarán aquí conforme estén listas sus fotografías y detalles.
          </p>
        </div>
        <div className="md:col-span-5 md:col-start-8">
          <ProductImage ratio="4/5" label="Imagen de colección" priority sizes="(min-width: 768px) 40vw, 100vw" />
        </div>
      </header>

      <div className="container-site mt-20 space-y-24">
        {groups.length === 0 ? (
          <div className="border-y border-ink/10 py-16 text-center">
            <p className="font-display text-3xl">Nueva colección en preparación</p>
            <p className="mx-auto mt-3 max-w-sm text-sm text-ink/60">
              Todavía no hay colecciones publicadas.
            </p>
          </div>
        ) : (
          groups.map(({ collection, products }) => (
            <section key={collection.id} aria-labelledby={`h-${collection.slug}`}>
              <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-ink/10 pb-6">
                <div>
                  {isDemoMode ? <DemoBadge /> : null}
                  <h2 id={`h-${collection.slug}`} className="mt-3 font-display text-4xl md:text-5xl">
                    {collection.name}
                  </h2>
                  {collection.description ? (
                    <p className="mt-2 text-sm text-ink/60">{collection.description}</p>
                  ) : null}
                </div>
                <span className="text-sm text-ink/60">{products.length} piezas</span>
              </div>
              <ProductGrid products={products} />
            </section>
          ))
        )}
      </div>
    </div>
  );
}
