import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/panel/auth/auth-card";
import { SetPasswordForm } from "@/components/panel/auth/auth-forms";
import { isSupabaseMode } from "@/config/demo";
import { getAuthUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Contraseña" };

/**
 * Definir o cambiar la contraseña PROPIA (tras invitación, recuperación o desde
 * "Mi cuenta"). Requiere sesión válida; Supabase Auth guarda la contraseña:
 * nunca pasa por nuestras tablas y ningún administrador puede verla.
 */
export default async function SetPasswordPage() {
  if (!isSupabaseMode) redirect("/panel");
  const user = await getAuthUser();
  if (!user) redirect("/panel/login");

  return (
    <AuthCard title="Tu contraseña" description={user.email ?? undefined}>
      <SetPasswordForm />
    </AuthCard>
  );
}
