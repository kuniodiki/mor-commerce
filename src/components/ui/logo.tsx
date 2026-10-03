import Image from "next/image";
import { brandLogo } from "@/config/brand";
import { cn } from "@/lib/cn";

export const LOGO_PENDING_LABEL = "LOGO MÓR — ARCHIVO FINAL PENDIENTE";

/**
 * Logo de MÓR. Mientras `brandLogo` sea null muestra un marcador identificado.
 * El marcador NO es una propuesta de logo: es texto con la tipografía de
 * titulares dentro de un recuadro punteado que ocupa el mismo espacio.
 * Para sustituirlo, definir `brandLogo` en src/config/brand.ts.
 */
export function Logo({
  tone = "dark",
  size = "md",
  className,
}: {
  tone?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const heights = { sm: "h-8", md: "h-10", lg: "h-16" } as const;

  if (brandLogo) {
    return (
      <Image
        src={brandLogo.src}
        width={brandLogo.width}
        height={brandLogo.height}
        alt="MÓR"
        priority
        className={cn("w-auto", heights[size], className)}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={LOGO_PENDING_LABEL}
      title={LOGO_PENDING_LABEL}
      className={cn(
        "relative inline-flex items-center justify-center border border-dashed px-3",
        heights[size],
        tone === "dark" ? "border-ink/40 text-ink" : "border-ivory/40 text-ivory",
        className,
      )}
    >
      <span
        className={cn(
          "font-display font-medium leading-none tracking-[0.2em]",
          size === "lg" ? "text-4xl" : size === "md" ? "text-2xl" : "text-xl",
        )}
      >
        MÓR
      </span>
      <span
        className={cn(
          "absolute -bottom-[0.55rem] left-1/2 -translate-x-1/2 whitespace-nowrap px-1 text-[0.5rem] font-medium uppercase tracking-[0.14em]",
          tone === "dark" ? "bg-ivory text-ink/60" : "bg-ink text-ivory/60",
        )}
      >
        Logo pendiente
      </span>
    </span>
  );
}
