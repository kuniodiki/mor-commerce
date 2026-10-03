/**
 * Identidad MÓR — punto ÚNICO de configuración de activos de marca.
 *
 * Públicos (los necesita el navegador):
 *   public/brand/logos/          logos completos originales (PNG)
 * Internos (fuera de public/, no se sirven por HTTP; ver docs/BRAND.md):
 *   references/brand/pdf/        Brand Kit, ficha "PRUEBA DISEÑO", catálogo, prueba de tarjeta
 *   references/brand/web/        brand-tokens.json, README-CLAUDE.md
 *   references/brand/monograms/  monogramas M — propuesta pendiente de aprobación
 *
 * Los archivos originales no se modifican. Los PNG de logo tienen margen
 * transparente amplio; `crop` describe el área visible del logo (medida sobre
 * el canal alfa) para que el componente <Logo> lo muestre sin deformarlo ni
 * recortar trazos.
 */

/** Colores para contextos sin CSS (metadata, OG, correos). En componentes usar tokens. */
export const brandColors = {
  ivory: "#E7E6E4", // "Gris claro" en el Brand Kit; "Marfil" en el plan
  ink: "#000000",
  wine: "#5E1F2D",
  gold: "#D4AF37",
} as const;

export interface BrandImageAsset {
  /** Ruta pública (codificada: los nombres originales tienen acentos y espacios). */
  src: string;
  /** Dimensiones del archivo original. */
  width: number;
  height: number;
  /** Área visible del logo dentro del archivo (px del original). */
  crop: { x: number; y: number; width: number; height: number };
  /** Descripción del archivo, para documentación. */
  description: string;
}

const publicPath = (path: string) => encodeURI(path);

/**
 * Logos completos originales. Fuente de la asignación: Brand Kit (pág. 3,
 * "Logo negro original" / "Logo blanco original").
 * Canónico confirmado por el propietario (2026-10-02): el logo negro ESPACIADO
 * es el principal sobre fondos claros. El logo blanco tiene composición compacta.
 */
export const brandLogos = {
  /** Fondos claros (marfil / blanco). Brand Kit: "Logo negro original". */
  primary: {
    src: publicPath("/brand/logos/MÓR · Logo negro · Transparente.png"),
    width: 1536,
    height: 1024,
    crop: { x: 133, y: 271, width: 1254, height: 555 },
    description: "Logo negro original, transparente",
  },
  /** Fondos oscuros (negro / vino). Brand Kit: "Logo blanco original". */
  light: {
    src: publicPath("/brand/logos/MÓR · Logo blanco · Transparente.png"),
    width: 1536,
    height: 1024,
    crop: { x: 212, y: 233, width: 1111, height: 642 },
    description: "Logo blanco original, transparente",
  },
  /** No existe variante oficial del logo completo en vino. */
  wine: null,
} satisfies Record<string, BrandImageAsset | null>;

/**
 * Aplicaciones del logo sobre fondo sólido (PNG sin transparencia), con la
 * composición compacta. Variante disponible como referencia; NO sustituye al
 * logo principal y no se usa en la interfaz.
 */
export const brandApplications = {
  ivory: publicPath("/brand/logos/MÓR_Aplicacion_Marfil.png"),
  wine: publicPath("/brand/logos/MÓR_Aplicacion_Vino.png"),
} as const;

/**
 * Monogramas "M" (SVG). Estado: PROPUESTA PENDIENTE DE APROBACIÓN
 * (README-CLAUDE.md, brand-tokens.json, Brand Kit pág. 3; confirmado por el
 * propietario el 2026-10-02). No se usan en favicon, navbar, panel, footer,
 * metadata ni icono de app.
 *
 * Rutas del repositorio (fuera de public/, no accesibles por URL). Si se
 * aprueban: copiarlos a public/brand/ o src/app/icon.svg y cambiar `approved`.
 */
export const brandMonograms = {
  approved: false,
  status: "Propuesta pendiente de aprobación",
  black: "references/brand/monograms/mor-monogram-black.svg",
  white: "references/brand/monograms/mor-monogram-white.svg",
  wine: "references/brand/monograms/mor-monogram-wine.svg",
} as const;

/** Documentos internos de referencia (rutas del repositorio, no URLs públicas). */
export const brandReferences = {
  brandKit: "references/brand/pdf/brand-kit.pdf",
  productSheet: "references/brand/pdf/prueba-diseno.pdf",
  catalog: "references/brand/pdf/catalogo-mor.pdf",
  businessCardProof: "references/brand/pdf/MOR-Tarjeta-Prueba-100-por-ciento.pdf",
  tokens: "references/brand/web/brand-tokens.json",
  readme: "references/brand/web/README-CLAUDE.md",
} as const;
