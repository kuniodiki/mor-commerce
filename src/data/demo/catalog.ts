/**
 * DATOS DE PRUEBA — catálogo ficticio para revisar la interfaz.
 * Sin materiales, medidas ni afirmaciones comerciales: esos campos quedan
 * en `null` ("Por documentar"). Los precios son ficticios y solo se usan
 * dentro del POS demo.
 */
import type { Collection, Product, ProductVariant } from "@/types/domain";

export const demoCollections: Collection[] = [
  {
    id: "col-demo-01",
    slug: "coleccion-demo-01",
    name: "Colección Demo 01",
    description: "Colección de prueba para revisar la navegación.",
    published: true,
  },
];

type DemoSeed = {
  code: string;
  name: string;
  categoryId: string;
  unit: Product["unit"];
  finishes: Array<{ name: string; code: string }>;
  sizes: string[] | null;
  priceCents: number;
};

const GOLD_TONE = { name: "Tono dorado", code: "G" };
const SILVER_TONE = { name: "Tono plateado", code: "S" };

const seeds: DemoSeed[] = [
  { code: "A001", name: "Anillo Demo 01", categoryId: "cat-anillos", unit: "pieza", finishes: [GOLD_TONE, SILVER_TONE], sizes: ["6", "7", "8"], priceCents: 45000 },
  { code: "A002", name: "Anillo Demo 02", categoryId: "cat-anillos", unit: "pieza", finishes: [GOLD_TONE], sizes: ["6", "7"], priceCents: 52000 },
  { code: "R001", name: "Aretes Demo 01", categoryId: "cat-aretes", unit: "par", finishes: [GOLD_TONE, SILVER_TONE], sizes: null, priceCents: 38000 },
  { code: "R002", name: "Aretes Demo 02", categoryId: "cat-aretes", unit: "par", finishes: [GOLD_TONE], sizes: null, priceCents: 41000 },
  { code: "C001", name: "Collar Demo 01", categoryId: "cat-collares", unit: "pieza", finishes: [GOLD_TONE], sizes: null, priceCents: 68000 },
  { code: "C002", name: "Collar Demo 02", categoryId: "cat-collares", unit: "pieza", finishes: [GOLD_TONE, SILVER_TONE], sizes: null, priceCents: 72000 },
  { code: "P001", name: "Pulsera Demo 01", categoryId: "cat-pulseras", unit: "pieza", finishes: [GOLD_TONE], sizes: null, priceCents: 49000 },
  { code: "P002", name: "Pulsera Demo 02", categoryId: "cat-pulseras", unit: "pieza", finishes: [SILVER_TONE], sizes: null, priceCents: 47000 },
];

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export const demoProducts: Product[] = seeds.map((s, i) => ({
  id: `prd-demo-${s.code}`,
  name: s.name,
  slug: slugify(s.name),
  description: "Descripción pendiente. Producto de prueba para revisar la ficha.",
  categoryId: s.categoryId,
  collectionId: i % 2 === 0 ? "col-demo-01" : null,
  status: "activo",
  published: true,
  material: null,
  finish: null,
  measurements: null,
  careNotes: null,
  unit: s.unit,
  isDemo: true,
}));

export const demoVariants: ProductVariant[] = seeds.flatMap((s) =>
  s.finishes.flatMap((finish) =>
    (s.sizes ?? [null]).map((size) => ({
      id: `var-demo-${s.code}-${finish.code}${size ? `-T${size}` : ""}`,
      productId: `prd-demo-${s.code}`,
      sku: ["DEMO", s.code, finish.code, size ? `T${size}` : null].filter(Boolean).join("-"),
      finish: finish.name,
      size,
      priceCents: s.priceCents,
      minStock: 1,
      active: true,
    })),
  ),
);
