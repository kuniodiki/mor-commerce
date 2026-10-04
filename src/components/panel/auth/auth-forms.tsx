"use client";

import { AlertCircle, MailCheck } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import {
  requestPasswordReset,
  resetPassword,
  signIn,
  updatePassword,
  type AuthFormState,
  type RecoveryRequestState,
} from "@/lib/auth/actions";
import { RECOVERY_NEUTRAL_MESSAGE } from "@/lib/auth/messages";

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

const initialRecovery: RecoveryRequestState = { sent: false, error: null };

/** Paso 1: pedir el enlace. Tras enviar, el formulario se sustituye por un mensaje neutro. */
export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, initialRecovery);

  if (state.sent) {
    return (
      <div className="space-y-4">
        <p role="status" className="flex items-start gap-2 rounded-sm bg-success/10 px-3 py-3 text-sm text-success">
          <MailCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
          {RECOVERY_NEUTRAL_MESSAGE}
        </p>
        <p className="text-xs text-ink/60">
          Abre el enlace en este mismo navegador. Si no llega en unos minutos, revisa tu carpeta de spam o vuelve a
          intentarlo más tarde.
        </p>
        <Link href="/panel/login" className="flex min-h-11 items-center justify-center text-sm text-wine underline-offset-4 hover:underline">
          Volver al acceso
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4" noValidate>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Correo</span>
        <input name="email" type="email" autoComplete="email" inputMode="email" required className={inputClass} />
      </label>
      <FormError message={state.error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Enviando…" : "Enviar enlace"}
      </Button>
      <Link href="/panel/login" className="flex min-h-11 items-center justify-center text-sm text-ink/60 underline-offset-4 hover:text-wine hover:underline">
        Volver al acceso
      </Link>
    </form>
  );
}

/** Paso 2: nueva contraseña (solo con sesión de recuperación válida; lo verifica el servidor). */
export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(resetPassword, initial);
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
        {pending ? "Guardando…" : "Guardar nueva contraseña"}
      </Button>
    </form>
  );
}
