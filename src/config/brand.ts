/**
 * Identidad MÓR para contextos donde no hay CSS (metadata, OG, correos).
 * En componentes usar siempre las utilidades de Tailwind (bg-ivory, text-wine…)
 * definidas en src/app/globals.css.
 */
export const brandColors = {
  ivory: "#E7E6E4",
  ink: "#000000",
  wine: "#5E1F2D",
  gold: "#D4AF37",
} as const;

/**
 * Logo aprobado. Mientras sea `null` se muestra el marcador
 * "LOGO MÓR — ARCHIVO FINAL PENDIENTE".
 * Para sustituirlo: colocar el archivo en /public/brand/ y definir aquí la ruta
 * y proporciones reales (ej. { src: "/brand/mor-logo.svg", width: 240, height: 80 }).
 */
export const brandLogo: { src: string; width: number; height: number } | null = null;
