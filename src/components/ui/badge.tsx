import type { ReactNode } from "react";
import { DEMO_LABEL } from "@/config/demo";
import { cn } from "@/lib/cn";

type Tone = "neutral" | "wine" | "success" | "warning" | "danger" | "info" | "demo";

const tones: Record<Tone, string> = {
  neutral: "bg-ink/5 text-ink/80 ring-ink/10",
  wine: "bg-wine/10 text-wine ring-wine/20",
  success: "bg-success/10 text-success ring-success/25",
  warning: "bg-warning/10 text-warning ring-warning/25",
  danger: "bg-danger/10 text-danger ring-danger/25",
  info: "bg-info/10 text-info ring-info/20",
  demo: "bg-ink text-gold ring-ink",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-xs px-2 py-0.5 text-[0.6875rem] font-medium ring-1 ring-inset",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Marca visible para cualquier dato ficticio. */
export function DemoBadge({ className }: { className?: string }) {
  return (
    <Badge tone="demo" className={cn("uppercase tracking-[0.12em]", className)}>
      {DEMO_LABEL}
    </Badge>
  );
}
