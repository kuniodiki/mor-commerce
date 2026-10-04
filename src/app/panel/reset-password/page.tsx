import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/panel/auth/auth-card";
import { ResetPasswordForm } from "@/components/panel/auth/auth-forms";
import { ButtonLink } from "@/components/ui/button";
import { isSupabaseMode } from "@/config/demo";
import { getRecoverySession } from "@/lib/auth/recovery";

export const metadata: Metadata = { title: "Nueva contraseña", referrer: "no-referrer" };

/**
 * Nueva contraseña tras abrir el enlace de recuperación. El servidor exige una
 * sesión de recuperación válida y reciente (no basta con estar conectado).
 */
export default async function ResetPasswordPage() {
  if (!isSupabaseMode) redirect("/panel");
  const session = await getRecoverySession();

  if (!session) {
    return (
      <AuthCard title="Enlace no válido" description="El enlace de recuperación no es válido o expiró.">
        <ButtonLink href="/panel/forgot-password" size="lg" className="w-full">
          Solicitar un enlace nuevo
        </ButtonLink>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Nueva contraseña" description={session.email ?? undefined}>
      <ResetPasswordForm />
    </AuthCard>
  );
}
