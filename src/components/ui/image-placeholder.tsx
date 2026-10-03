import Image from "next/image";
import { cn } from "@/lib/cn";

type Ratio = "4/5" | "1/1" | "3/4" | "16/9" | "21/9" | "free";

const ratios: Record<Ratio, string> = {
  "4/5": "aspect-[4/5]",
  "1/1": "aspect-square",
  "3/4": "aspect-[3/4]",
  "16/9": "aspect-video",
  "21/9": "aspect-[21/9]",
  free: "",
};

/**
 * Espacio de fotografía con proporción reservada.
 * Sin `src` muestra un marcador "Fotografía pendiente". Al tener la
 * fotografía real basta con pasar `src` y `alt`: el layout no cambia.
 */
export function ProductImage({
  src,
  alt,
  ratio = "4/5",
  label,
  tone = "ivory",
  sizes = "(min-width: 1024px) 25vw, 50vw",
  priority,
  className,
}: {
  src?: string | null;
  alt?: string;
  ratio?: Ratio;
  label?: string;
  tone?: "ivory" | "wine" | "ink";
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  const toneClasses = {
    ivory: "bg-ivory-soft text-ink/45",
    wine: "bg-wine text-ivory/70",
    ink: "bg-ink-soft text-ivory/55",
  }[tone];

  return (
    <div className={cn("relative w-full overflow-hidden", ratios[ratio], toneClasses, className)}>
      {src ? (
        <Image src={src} alt={alt ?? ""} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <div
          role="img"
          aria-label={`Fotografía pendiente${label ? `: ${label}` : ""}`}
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center"
        >
          {/* Línea fina: separador de marca (Brand Kit: "línea vino como separación fina") */}
          <span aria-hidden className={cn("h-px w-10", tone === "ivory" ? "bg-wine/60" : "bg-current opacity-60")} />
          <span className="label-caps text-[0.625rem] opacity-90">Fotografía pendiente</span>
          {label ? <span className="max-w-[14rem] text-[0.6875rem] opacity-80">{label}</span> : null}
        </div>
      )}
    </div>
  );
}
