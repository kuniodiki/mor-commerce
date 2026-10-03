import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/panel/auth/auth-card";
import { LoginForm } from "@/components/panel/auth/auth-forms";
import { Button } from "@/components/ui/button";
import { isSupabaseMode } from "@/config/demo";
import { signOut } from "@/lib/auth/actions";
import { getAuthUser, getStaffSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Acceso" };

const notices: Record<string, string> = {
  inactiva: "Tu cuenta no está activa. Pide a la administración que la habilite.",
  "enlace-invalido": "El enlace no es válido o expiró. Pide una nueva invitación.",
};

export default async function LoginPage(props: PageProps<"/panel/login">) {
  // En modo demo no hay autenticación: el panel demo se abre directamente.
  if (!isSupabaseMode) redirect("/panel");

  const { estado } = await props.searchParams;
  const notice = typeof estado === "string" ? notices[estado] : undefined;

  const user = await getAuthUser();
  if (user) {
    const session = await getStaffSession();
    if (session?.active) redirect("/panel");

    // Sesión válida pero cuenta inactiva: ofrecer cerrar sesión.
    return (
      <AuthCard title="Cuenta inactiva" description={notices.inactiva}>
        <form action={signOut}>
          <Button type="submit" variant="outline" size="lg" className="w-full">
            Cerrar sesión
          </Button>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Panel MÓR"
      description={notice ? <span className="text-danger">{notice}</span> : "Entra con la cuenta que te asignó la administración."}
    >
      <LoginForm />
    </AuthCard>
  );
}
