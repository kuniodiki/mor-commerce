import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "dark" | "outline" | "outline-light" | "ghost";
type Size = "sm" | "md" | "lg" | "lg-caps";

const base =
  "inline-flex items-center justify-center gap-2 font-sans font-medium tracking-wide transition-colors select-none disabled:cursor-not-allowed disabled:opacity-45 aria-disabled:cursor-not-allowed aria-disabled:opacity-45";

const variants: Record<Variant, string> = {
  primary: "bg-wine text-ivory hover:bg-wine-deep",
  dark: "bg-ink text-ivory hover:bg-ink-soft",
  outline: "border border-ink/80 text-ink hover:bg-ink hover:text-ivory",
  "outline-light": "border border-ivory/70 text-ivory hover:bg-ivory hover:text-ink",
  ghost: "text-ink hover:bg-ink/5",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3 text-xs rounded-xs",
  md: "h-11 px-5 text-sm rounded-xs",
  lg: "h-13 px-6 text-sm rounded-xs",
  /** Botón editorial de la web pública. */
  "lg-caps": "h-13 px-7 text-sm uppercase tracking-[0.14em] rounded-xs",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

type ButtonProps = ComponentProps<"button"> & { variant?: Variant; size?: Size };

export function Button({ variant, size, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: Variant; size?: Size };

export function ButtonLink({ variant, size, className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}
