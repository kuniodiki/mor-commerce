"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClasses } from "@/components/ui/button";
import type { ActionResult } from "@/lib/catalog/admin-actions";
import { cn } from "@/lib/cn";

type ServerAction = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

const initial: ActionResult = { ok: false, message: null };

/**
 * Formulario ligado a una Server Action. Muestra el resultado real devuelto
 * por el servidor (éxito o error); nunca asume éxito en el cliente.
 */
export function ActionForm({
  action,
  children,
  className,
  hidden,
  inlineMessage,
}: {
  action: ServerAction;
  children: ReactNode;
  className?: string;
  /** Campos ocultos (ids). */
  hidden?: Record<string, string>;
  /** Mensaje compacto a la derecha (para filas). */
  inlineMessage?: boolean;
}) {
  const [state, formAction] = useActionState(action, initial);
  return (
    // Con Server Actions React envía multipart/form-data automáticamente (archivos incluidos).
    <form action={formAction} className={className}>
      {hidden ? Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />) : null}
      {children}
      <ActionMessage state={state} compact={inlineMessage} />
    </form>
  );
}

export function ActionMessage({ state, compact }: { state: ActionResult; compact?: boolean }) {
  if (!state.message) return null;
  const Icon = state.ok ? CheckCircle2 : AlertCircle;
  return (
    <p
      key={state.at}
      role={state.ok ? "status" : "alert"}
      className={cn(
        "flex items-start gap-1.5 text-xs",
        compact ? "mt-1" : "mt-3 rounded-sm px-3 py-2",
        state.ok ? "text-success" : "text-danger",
        !compact && (state.ok ? "bg-success/10" : "bg-danger/10"),
      )}
    >
      <Icon aria-hidden className="mt-px size-3.5 shrink-0" />
      {state.message}
    </p>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  size = "md",
  className,
  name,
  value,
  disabled,
  title,
}: {
  children: ReactNode;
  variant?: "primary" | "dark" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  className?: string;
  name?: string;
  value?: string;
  disabled?: boolean;
  title?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending || disabled}
      title={title}
      className={buttonClasses(variant, size, className)}
    >
      {pending ? "Guardando…" : children}
    </button>
  );
}

export const inputClass =
  "h-11 w-full rounded-sm border border-ink/20 bg-surface px-3 text-base outline-none focus:border-wine focus:ring-1 focus:ring-wine sm:text-sm";

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block space-y-1", className)}>
      <span className="text-xs font-medium text-ink/70">{label}</span>
      {children}
      {hint ? <span className="block text-[0.6875rem] text-ink/50">{hint}</span> : null}
    </label>
  );
}
