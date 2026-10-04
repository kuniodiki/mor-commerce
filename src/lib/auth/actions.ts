"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getRecoverySession, siteBaseUrl } from "./recovery";

export interface AuthFormState {
  error: string | null;
  /** Correo enviado, para no vaciar el campo tras un error. Nunca la contraseña. */
  email?: string;
}

/** Inicio de sesión con correo y contraseña. No existe registro público. */
export async function signIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) return { error: "Escribe tu correo y contraseña.", email };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    // Fallo de red/servidor (sin status HTTP o 5xx): no culpar a la contraseña.
    if (error && (!error.status || error.status >= 500)) {
      return { error: "No se pudo conectar con el servidor. Intenta de nuevo en unos minutos.", email };
    }
    // Mensaje genérico: no revela si la cuenta existe.
    return { error: "Correo o contraseña incorrectos.", email };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile?.active) {
    await supabase.auth.signOut();
    return { error: "Tu cuenta no está activa. Pide a la administración que la habilite.", email };
  }

  redirect("/panel");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/panel/login");
}

/** Establecer contraseña tras aceptar una invitación o recuperar acceso. */
export async function updatePassword(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (password.length < 10) return { error: "La contraseña debe tener al menos 10 caracteres." };
  if (password !== confirm) return { error: "Las contraseñas no coinciden." };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return { error: "La sesión expiró. Abre de nuevo el enlace de invitación." };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "No se pudo guardar la contraseña. Intenta de nuevo." };

  redirect("/panel");
}

// -----------------------------------------------------------------------------
// Recuperación de contraseña ("Olvidé mi contraseña")
// -----------------------------------------------------------------------------

export interface RecoveryRequestState {
  /** true tras procesar la solicitud (exista o no la cuenta). */
  sent: boolean;
  error: string | null;
}

const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Pide a Supabase el correo de recuperación (flujo PKCE de @supabase/ssr: el
 * verificador queda en una cookie de este navegador). No usa la Admin API.
 * La respuesta es SIEMPRE la misma para correos existentes o no; los fallos de
 * Supabase (límite de envíos, etc.) solo se registran en servidor, sin el correo.
 */
export async function requestPasswordReset(
  _prev: RecoveryRequestState,
  formData: FormData,
): Promise<RecoveryRequestState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL_FORMAT.test(email) || email.length > 254) {
    return { sent: false, error: "Escribe un correo válido." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteBaseUrl()}/panel/auth/recovery`,
  });
  if (error) console.warn("[recuperación] Supabase no procesó la solicitud:", error.status ?? "sin estado", error.code ?? "");

  return { sent: true, error: null };
}

/**
 * Define la nueva contraseña. Solo con una sesión de recuperación válida y
 * reciente (enlace de correo verificado por Supabase). Supabase Auth guarda la
 * contraseña; nunca pasa por nuestras tablas ni por logs. Al terminar se
 * cierran TODAS las sesiones del usuario y se vuelve al acceso.
 */
export async function resetPassword(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (password.length < 10) return { error: "La contraseña debe tener al menos 10 caracteres." };
  if (password !== confirm) return { error: "Las contraseñas no coinciden." };

  const session = await getRecoverySession();
  if (!session) {
    return { error: "El enlace de recuperación no es válido o expiró. Solicita uno nuevo." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "La nueva contraseña debe ser distinta de la anterior." };
    if (error.code === "weak_password") return { error: "La contraseña es demasiado débil. Usa una más larga o variada." };
    return { error: "No se pudo guardar la contraseña. Solicita un enlace nuevo e inténtalo otra vez." };
  }

  // Cierra la sesión de recuperación y cualquier otra sesión abierta de esa cuenta.
  await supabase.auth.signOut({ scope: "global" });
  redirect("/panel/login?estado=contrasena-actualizada");
}
