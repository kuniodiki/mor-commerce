import Link from "next/link";
import { DemoBadge } from "@/components/ui/badge";
import { ProductImage } from "@/components/ui/image-placeholder";
import { formatMoney } from "@/lib/format";
import type { PublicProduct } from "@/lib/data/catalog";

/** Ficha compacta: imagen protagonista, texto mínimo, sin caja. */
export function ProductCard({ product, priority }: { product: PublicProduct; priority?: boolean }) {
  const primary = product.images.find((i) => i.isPrimary) ?? product.images[0];
  return (
    <Link href={`/producto/${product.slug}`} className="group block">
      <div className="relative">
        <ProductImage
          src={primary?.storagePath}
          alt={primary?.alt ?? product.name}
          label={product.category.name}
          priority={priority}
          className="transition-opacity duration-300 group-hover:opacity-90"
        />
        {product.isDemo ? <DemoBadge className="absolute left-2 top-2" /> : null}
      </div>
      <div className="mt-3 space-y-1">
        <p className="label-caps text-[0.625rem] text-ink/50">{product.category.name}</p>
        <h3 className="font-display text-xl leading-tight group-hover:text-wine">{product.name}</h3>
        <p className="text-sm text-ink/70">{formatMoney(product.priceCents)}</p>
      </div>
    </Link>
  );
}
