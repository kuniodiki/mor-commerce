import type { ReactNode } from "react";
import type { PublicProduct } from "@/lib/data/catalog";
import { ProductCard } from "./product-card";

export function ProductGrid({
  products,
  empty,
}: {
  products: PublicProduct[];
  empty?: ReactNode;
}) {
  if (products.length === 0) {
    return (
      <div className="border-y border-ink/10 py-16 text-center">
        {empty ?? (
          <>
            <p className="font-display text-3xl">Muy pronto</p>
            <p className="mx-auto mt-3 max-w-sm text-sm text-ink/60">
              Las piezas se publicarán aquí cuando estén listas sus fotografías y datos.
            </p>
          </>
        )}
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard product={p} priority={i < 2} />
        </li>
      ))}
    </ul>
  );
}
