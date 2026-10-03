import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/components/store/product-grid";
import { DemoBadge } from "@/components/ui/badge";
import { getCategories, getCategoryBySlug, getPublishedProducts } from "@/lib/data/catalog";
import { cn } from "@/lib/cn";

export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata(props: PageProps<"/categoria/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const category = await getCategoryBySlug(slug);
  return { title: category?.name ?? "Categoría" };
}

export default async function CategoryPage(props: PageProps<"/categoria/[slug]">) {
  const { slug } = await props.params;
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  const [categories, products] = await Promise.all([
    getCategories(),
    getPublishedProducts({ categoryId: category.id }),
  ]);

  return (
    <div className="container-site pb-24 pt-12 md:pt-20">
      <header className="flex flex-col gap-6 border-b border-ink/10 pb-8 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="label-caps text-wine">Categoría</p>
          <h1 className="mt-3 font-display text-6xl leading-none md:text-8xl">{category.name}</h1>
        </div>
        <div className="flex items-center gap-3 text-sm text-ink/60">
          {products.some((p) => p.isDemo) ? <DemoBadge /> : null}
          <span>
            {products.length} {products.length === 1 ? "pieza" : "piezas"}
          </span>
        </div>
      </header>

      <nav aria-label="Categorías" className="-mx-4 overflow-x-auto px-4 py-6">
        <ul className="flex min-w-max gap-2">
          {categories.map((c) => {
            const active = c.id === category.id;
            return (
              <li key={c.id}>
                <Link
                  href={`/categoria/${c.slug}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex h-10 items-center rounded-full border px-4 text-xs font-medium uppercase tracking-[0.14em] transition-colors",
                    active ? "border-ink bg-ink text-ivory" : "border-ink/20 hover:border-ink",
                  )}
                >
                  {c.name}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-4">
        <ProductGrid products={products} />
      </div>
    </div>
  );
}
