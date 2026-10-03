import Image from "next/image";
import { brandLogos, type BrandImageAsset } from "@/config/brand";
import { cn } from "@/lib/cn";

type Tone = "dark" | "light";
type Size = "xs" | "sm" | "md" | "lg";

/** Altura del área visible del logo. El ancho se deriva de su proporción real. */
const heights: Record<Size, string> = {
  xs: "h-7",
  sm: "h-9",
  md: "h-12",
  lg: "h-20",
};

/** Ancho aproximado de descarga para next/image (incluye el margen transparente). */
const sizesAttr: Record<Size, string> = {
  xs: "120px",
  sm: "160px",
  md: "220px",
  lg: "360px",
};

/**
 * Logo oficial de MÓR (archivo original, sin reconstrucción tipográfica).
 *
 * - `tone="dark"`  → logo negro, para fondos claros (marfil/blanco).
 * - `tone="light"` → logo blanco, para fondos oscuros (negro/vino).
 *
 * Los PNG originales tienen margen transparente amplio; se muestra solo el área
 * del logo (`crop` en src/config/brand.ts) conservando la proporción exacta.
 */
export function Logo({
  tone = "dark",
  size = "md",
  priority,
  className,
}: {
  tone?: Tone;
  size?: Size;
  priority?: boolean;
  className?: string;
}) {
  const asset: BrandImageAsset = tone === "light" ? brandLogos.light : brandLogos.primary;
  const { crop } = asset;

  return (
    <span
      className={cn("relative inline-block shrink-0 overflow-hidden align-middle", heights[size], className)}
      style={{ aspectRatio: `${crop.width} / ${crop.height}` }}
    >
      <Image
        src={asset.src}
        alt="MÓR joyería"
        width={asset.width}
        height={asset.height}
        sizes={sizesAttr[size]}
        priority={priority}
        draggable={false}
        className="absolute h-auto max-w-none select-none"
        style={{
          width: `${(asset.width / crop.width) * 100}%`,
          left: `${(-crop.x / crop.width) * 100}%`,
          top: `${(-crop.y / crop.height) * 100}%`,
        }}
      />
    </span>
  );
}
