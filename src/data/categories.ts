import type { Category } from "@/types/domain";

/**
 * Categorías iniciales (reales, definidas por MÓR). Para añadir una nueva
 * basta con agregarla aquí; en Fase 2 vendrán de la tabla `categories`.
 */
export const categories: Category[] = [
  { id: "cat-anillos", slug: "anillos", name: "Anillos", description: null, sortOrder: 1 },
  { id: "cat-aretes", slug: "aretes", name: "Aretes", description: null, sortOrder: 2 },
  { id: "cat-collares", slug: "collares", name: "Collares", description: null, sortOrder: 3 },
  { id: "cat-pulseras", slug: "pulseras", name: "Pulseras", description: null, sortOrder: 4 },
];
