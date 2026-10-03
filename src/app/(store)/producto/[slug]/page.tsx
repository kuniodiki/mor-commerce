import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/components/store/product-grid";
import { VariantPicker } from "@/components/store/variant-picker";
import { WhatsAppButton } from "@/components/store/whatsapp-button";
import { DemoBadge } from "@/components/ui/badge";
import { ProductImage } from "@/components/ui/image-placeholder";
import { PendingValue } from "@/components/ui/pending";
import { formatMoney } from "@/lib/format";
import { getProductBySlug, getPublishedProducts } from "@/lib/data/catalog";

export async function generateStaticParams() {
  const products = await getPublishedProducts();
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata(props: PageProps<"/producto/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Producto" };
  // Los productos de prueba nunca deben indexarse.
  return { title: product.name, robots: product.isDemo ? { index: false, follow: false } : undefined };
}

export default async function ProductPage(props: PageProps<"/producto/[slug]">) {
  const { slug } = await props.params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const related = (await getPublishedProducts({ categoryId: product.category.id }))
    .filter((p) => p.id !== product.id)
    .slice(0, 4);

  const gallery = product.images.length > 0 ? product.images : null;
  const unitLabel = product.unit === "par" ? "Se vende por par" : null;

  return (
    <div className="pb-24">
      <div className="container-site pt-6 md:pt-10">
        <nav aria-label="Ruta" className="text-xs text-ink/55">
          <Link href="/" className="hover:text-ink">
            Inicio
          </Link>
          <span className="mx-2">/</span>
          <Link href={`/categoria/${product.category.slug}`} className="hover:text-ink">
            {product.category.name}
          </Link>
          <span className="mx-2">/</span>
          <span className="text-ink">{product.name}</span>
        </nav>
      </div>

      <div className="container-site mt-6 grid gap-10 lg:grid-cols-12 lg:gap-14">
        {/* Galería: imagen principal 4:5 + miniaturas reservadas */}
        <div className="lg:col-span-7">
          <div className="-mx-4 sm:mx-0">
            <ProductImage
              src={gallery?.[0]?.storagePath}
              alt={gallery?.[0]?.alt ?? product.name}
              label={`${product.name} · principal`}
              priority
              sizes="(min-width: 1024px) 55vw, 100vw"
            />
          </div>
          <ul className="mt-3 grid grid-cols-3 gap-3">
            {[1, 2, 3].map((n) => (
              <li key={n}>
                <ProductImage src={gallery?.[n]?.storagePath} alt={gallery?.[n]?.alt} label={`Vista ${n + 1}`} sizes="20vw" />
              </li>
            ))}
          </ul>
        </div>

        {/* Información */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            {product.isDemo ? <DemoBadge /> : null}
            <p className="label-caps mt-4 text-ink/55">{product.category.name}</p>
            <h1 className="mt-2 font-display text-5xl leading-[1.02] md:text-6xl">{product.name}</h1>
            {/* Precio como en la ficha aprobada: Cormorant en vino, con "MXN" */}
            <p className="mt-4 font-display text-3xl text-wine">
              {formatMoney(product.priceCents)}
              {product.priceCents !== null ? " MXN" : null}
            </p>
            {unitLabel ? <p className="mt-1 text-xs text-ink/55">{unitLabel}</p> : null}

            {product.description ? (
              <p className="mt-6 max-w-md text-sm leading-relaxed text-ink/70">{product.description}</p>
            ) : null}

            <div className="mt-8 border-t border-ink/10 pt-8">
              <VariantPicker variants={product.variants} />
            </div>

            <dl className="mt-8 divide-y divide-ink/10 border-y border-wine/40 text-sm">
              {/* Campos en el orden de la ficha "PRUEBA DISEÑO" */}
              <Detail term="Material">{product.material ?? <PendingValue />}</Detail>
              <Detail term="Acabado">
                <PendingValue />
              </Detail>
              <Detail term="Medidas / talla">{product.measurements ?? <PendingValue />}</Detail>
              <Detail term="Disponibilidad">
                {product.available === null ? (
                  <PendingValue>Sin existencias registradas</PendingValue>
                ) : product.available ? (
                  "Disponible"
                ) : (
                  "Agotado"
                )}
              </Detail>
              <Detail term="Cuidados">
                {product.careNotes ?? (
                  <Link href="/cuidados" className="underline underline-offset-4 hover:text-wine">
                    Ver guía de cuidados
                  </Link>
                )}
              </Detail>
            </dl>

            <div className="mt-8">
              {product.isDemo ? (
                <p className="text-xs leading-relaxed text-ink/60">
                  Producto de prueba: no está a la venta. La consulta por WhatsApp se habilitará para productos
                  publicados.
                </p>
              ) : (
                <WhatsAppButton message={`Hola, me interesa ${product.name}.`} />
              )}
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 ? (
        <section aria-labelledby="h-relacionados" className="container-site mt-28">
          <h2 id="h-relacionados" className="mb-10 font-display text-4xl">
            También en {product.category.name.toLowerCase()}
          </h2>
          <ProductGrid products={related} />
        </section>
      ) : null}
    </div>
  );
}

function Detail({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-4 py-3.5">
      <dt className="text-ink/55">{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}
