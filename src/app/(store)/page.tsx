import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { ProductGrid } from "@/components/store/product-grid";
import { WhatsAppButton } from "@/components/store/whatsapp-button";
import { DemoBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { ProductImage } from "@/components/ui/image-placeholder";
import { ProvisionalNote } from "@/components/ui/pending";
import { isDemoMode } from "@/config/demo";
import { siteConfig } from "@/config/site";
import { getCategories, getPublishedProducts } from "@/lib/data/catalog";

export default async function HomePage() {
  const [categories, featured] = await Promise.all([
    getCategories(),
    getPublishedProducts({ limit: 4 }),
  ]);

  return (
    <>
      {/* 1 · Hero */}
      <section className="container-site grid gap-10 pb-16 pt-10 md:grid-cols-12 md:gap-8 md:pt-16 lg:pb-28">
        <div className="flex flex-col justify-end md:col-span-6 lg:col-span-5 lg:pb-10">
          <p className="label-caps text-wine">Nueva colección · en preparación</p>
          <h1 className="mt-6 font-display text-display font-normal">
            Haz que el look sea <em className="text-wine">tuyo.</em>
          </h1>
          {/* Frase oficial del Brand Kit */}
          <p className="mt-6 max-w-md font-display text-2xl italic leading-snug text-ink/80 md:text-3xl">
            Una pieza. Mucha personalidad.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/colecciones" size="lg-caps">
              Ver colecciones
            </ButtonLink>
            <ButtonLink href="/contacto" variant="outline" size="lg-caps">
              Contacto
            </ButtonLink>
          </div>
        </div>

        <div className="relative md:col-span-6 lg:col-span-7">
          <div className="ml-auto w-[88%] md:w-[82%]">
            <ProductImage ratio="4/5" label="Fotografía editorial principal" priority sizes="(min-width: 768px) 45vw, 88vw" />
          </div>
          <div className="absolute bottom-[-2.5rem] left-0 hidden w-[38%] border-[6px] border-ivory sm:block">
            <ProductImage ratio="4/5" tone="wine" label="Detalle" sizes="20vw" />
          </div>
        </div>
      </section>

      {/* 2 · Categorías */}
      <section aria-labelledby="h-categorias" className="container-site py-16 md:py-24">
        {/* Encabezado de sección: titular + línea vino fina (Brand Kit / catálogo) */}
        <div className="mb-10 border-b border-wine/70 pb-5">
          <h2 id="h-categorias" className="font-display text-4xl md:text-5xl">
            Explora
          </h2>
          <p className="mt-2 text-sm text-ink/65">Encuentra tu próxima pieza.</p>
        </div>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
          {categories.map((c, i) => (
            <li key={c.id}>
              <Link href={`/categoria/${c.slug}`} className="group block">
                <ProductImage ratio="3/4" label={c.name} sizes="(min-width: 1024px) 25vw, 50vw" />
                <div className="mt-3 flex items-baseline justify-between gap-2 border-b border-ink/15 pb-3">
                  <span className="flex items-baseline gap-3">
                    <span className="text-[0.625rem] tracking-[0.2em] text-ink/40">{String(i + 1).padStart(2, "0")}</span>
                    <span className="font-display text-2xl group-hover:text-wine md:text-3xl">{c.name}</span>
                  </span>
                  <ArrowRight aria-hidden className="size-4 shrink-0 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 3 · Nueva colección */}
      {/* Campaña sobre vino (Brand Kit: "Vino — campaña y énfasis") */}
      <section aria-labelledby="h-coleccion" className="bg-wine text-ivory">
        <div className="container-site grid gap-12 py-20 md:grid-cols-12 md:py-28">
          <div className="md:col-span-5 md:self-center">
            <span aria-hidden className="block h-px w-12 bg-gold" />
            <p className="label-caps mt-6 text-ivory/65">Selección</p>
            <h2 id="h-coleccion" className="mt-4 font-display text-5xl leading-[1.02] md:text-6xl">
              La primera colección de MÓR
            </h2>
            <p className="mt-6 max-w-md text-sm leading-relaxed text-ivory/80">
              Estamos preparando la primera selección. Cada pieza se presentará aquí con sus fotografías y
              detalles confirmados.
            </p>
            <ButtonLink href="/colecciones" variant="outline-light" size="lg-caps" className="mt-9">
              Ver colecciones
            </ButtonLink>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:col-span-7">
            <ProductImage ratio="4/5" label="Colección · imagen 1" sizes="30vw" />
            <ProductImage ratio="4/5" label="Colección · imagen 2" className="mt-12 md:mt-20" sizes="30vw" />
          </div>
        </div>
      </section>

      {/* 4 · Bloque editorial */}
      <section aria-labelledby="h-marca" className="container-site py-24 text-center md:py-36">
        <span aria-hidden className="mx-auto block h-10 w-px bg-wine" />
        <h2 id="h-marca" className="sr-only">
          Sobre MÓR
        </h2>
        {/* Frase oficial del catálogo maestro */}
        <p className="mx-auto mt-10 max-w-4xl font-display text-5xl leading-[1.05] md:text-7xl">
          Combina <em className="text-wine">a tu manera.</em>
        </p>
        <p className="mx-auto mt-8 max-w-lg text-sm leading-relaxed text-ink/65">
          En MÓR seleccionamos joyería con carácter propio: piezas para combinar, superponer y hacer tuyas.
        </p>
        {isDemoMode ? <ProvisionalNote className="mt-8 justify-center text-ink" /> : null}
      </section>

      {/* 5 · Destacados */}
      <section aria-labelledby="h-destacados" className="container-site pb-24">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-3">
            {featured.some((p) => p.isDemo) ? <DemoBadge /> : null}
            <h2 id="h-destacados" className="font-display text-4xl md:text-5xl">
              Selección destacada
            </h2>
          </div>
          {featured.length > 0 ? (
            <Link href="/colecciones" className="label-caps inline-flex items-center gap-2 hover:text-wine">
              Ver todo <ArrowUpRight aria-hidden className="size-3.5" />
            </Link>
          ) : null}
        </div>
        <ProductGrid products={featured} />
      </section>

      {/* 6 · Contacto */}
      <section aria-labelledby="h-contacto" className="border-t border-wine/40">
        <div className="container-site grid gap-8 py-20 md:grid-cols-2 md:items-end md:py-24">
          <div>
            <p className="label-caps text-wine">MÓR / Contacto</p>
            <h2 id="h-contacto" className="mt-4 font-display text-4xl leading-tight md:text-5xl">
              Escríbenos con el nombre o SKU.
            </h2>
          </div>
          <div className="space-y-4 md:justify-self-end">
            <p className="max-w-sm text-sm leading-relaxed text-ink/70">
              WhatsApp · {siteConfig.contact.whatsappDisplay}
            </p>
            <WhatsAppButton message="Hola, me interesa conocer las piezas de MÓR." />
          </div>
        </div>
      </section>
    </>
  );
}
