"use client";

import { AlertCircle } from "lucide-react";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { signIn, updatePassword, type AuthFormState } from "@/lib/auth/actions";

const initial: AuthFormState = { error: null };

const inputClass =
  "h-12 w-full rounded-sm border border-ink/20 bg-surface px-3 text-base outline-none focus:border-wine focus:ring-1 focus:ring-wine";

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-sm bg-danger/10 px-3 py-2 text-sm text-danger">
      <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
      {message}
    </p>
  );
}

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, initial);
  return (
    <form action={action} className="space-y-4" noValidate>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Correo</span>
        <input
          key={state.email ?? ""}
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.email ?? ""}
          className={inputClass}
        />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Contraseña</span>
        <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </label>
      <FormError message={state.error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}

export function SetPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, initial);
  return (
    <form action={action} className="space-y-4" noValidate>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Nueva contraseña</span>
        <input name="password" type="password" autoComplete="new-password" minLength={10} required className={inputClass} />
        <span className="text-xs text-ink/55">Mínimo 10 caracteres.</span>
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Confirmar contraseña</span>
        <input name="confirm" type="password" autoComplete="new-password" minLength={10} required className={inputClass} />
      </label>
      <FormError message={state.error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Guardando…" : "Guardar contraseña"}
      </Button>
    </form>
  );
}
