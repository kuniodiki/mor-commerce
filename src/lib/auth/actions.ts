"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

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
