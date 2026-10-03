import { Clock } from "lucide-react";
import type { ReactNode } from "react";
import { NEXT_PHASE_LABEL } from "@/config/demo";
import { cn } from "@/lib/cn";

/** Valor comercial todavía no documentado (material, medidas, precio…). */
export function PendingValue({ children = "Por documentar" }: { children?: ReactNode }) {
  return <span className="italic text-ink/55">{children}</span>;
}

/** Nota discreta para textos provisionales pendientes de aprobación. */
export function ProvisionalNote({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <p className={cn("label-caps flex items-center gap-1.5 text-[0.625rem] text-current opacity-60", className)}>
      <Clock aria-hidden className="size-3" />
      {children ?? "Texto provisional · pendiente de aprobación"}
    </p>
  );
}

/** Aviso de acción que todavía no existe. Nunca simula éxito. */
export function NextPhaseNote({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <p className={cn("flex items-center gap-1.5 text-xs text-ink/60", className)}>
      <Clock aria-hidden className="size-3.5 shrink-0" />
      {children ?? NEXT_PHASE_LABEL}
    </p>
  );
}
