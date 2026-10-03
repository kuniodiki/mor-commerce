import { Clock } from "lucide-react";
import type { ReactNode } from "react";
import { buttonClasses } from "@/components/ui/button";
import { NEXT_PHASE_LABEL } from "@/config/demo";
import { cn } from "@/lib/cn";

/** Componentes compactos del panel: densidad, números y acciones claras. */

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-3xl leading-tight md:text-4xl">{title}</h1>
        {description ? <p className="mt-1 text-sm text-ink/60">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Surface({
  title,
  action,
  children,
  className,
  flush,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Sin padding interno (tablas/listas a sangre). */
  flush?: boolean;
}) {
  return (
    <section className={cn("rounded-md bg-surface shadow-panel", className)}>
      {title ? (
        <div className="flex items-center justify-between gap-3 border-b border-ink/10 px-4 py-3">
          <h2 className="text-sm font-semibold">{title}</h2>
          {action}
        </div>
      ) : null}
      <div className={flush ? "" : "p-4"}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-md bg-surface p-4 shadow-panel">
      <p className="text-xs text-ink/55">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{value}</p>
      {hint ? <p className="mt-1 text-[0.6875rem] text-ink/50">{hint}</p> : null}
    </div>
  );
}

/**
 * Botón de una acción que todavía no existe. Se muestra deshabilitado con su
 * motivo visible: nunca simula que la operación ocurrió.
 */
export function NextPhaseButton({
  children,
  icon,
  variant = "outline",
  className,
}: {
  children: ReactNode;
  icon?: ReactNode;
  variant?: "primary" | "dark" | "outline";
  className?: string;
}) {
  return (
    <span className={cn("inline-flex flex-col items-start gap-1", className)}>
      <button type="button" disabled className={buttonClasses(variant, "sm")} title={NEXT_PHASE_LABEL}>
        {icon}
        {children}
      </button>
      <span className="flex items-center gap-1 text-[0.625rem] text-ink/50">
        <Clock aria-hidden className="size-3" />
        {NEXT_PHASE_LABEL}
      </span>
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  children,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      {icon ? <div className="mb-3 text-ink/35">{icon}</div> : null}
      <p className="font-medium">{title}</p>
      {children ? <div className="mt-1 max-w-sm text-sm text-ink/60">{children}</div> : null}
    </div>
  );
}

/** Tabla base con desplazamiento horizontal controlado en pantallas angostas. */
export function Table({ children, minWidth = "40rem" }: { children: ReactNode; minWidth?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

export const th = "whitespace-nowrap border-b border-ink/10 px-4 py-2.5 text-xs font-medium text-ink/55";
export const td = "whitespace-nowrap border-b border-ink/5 px-4 py-3";

/**
 * Sección operativa que todavía no existe con datos reales (modo supabase).
 * Nunca muestra datos ficticios ni simula operaciones.
 */
export function PhasePending({ title, phase, children }: { title: string; phase: string; children?: ReactNode }) {
  return (
    <>
      <PageHeader title={title} />
      <Surface>
        <EmptyState icon={<Clock className="size-7" />} title={`Disponible en la ${phase}`}>
          {children}
        </EmptyState>
      </Surface>
    </>
  );
}
