import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/panel/auth/auth-card";
import { LoginForm } from "@/components/panel/auth/auth-forms";
import { Button } from "@/components/ui/button";
import { isSupabaseMode } from "@/config/demo";
import { signOut } from "@/lib/auth/actions";
import { getAuthUser, getStaffSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Acceso" };

const notices: Record<string, { text: string; tone: "error" | "success" }> = {
  inactiva: { text: "Tu cuenta no está activa. Pide a la administración que la habilite.", tone: "error" },
  "enlace-invalido": { text: "El enlace no es válido o expiró. Pide una nueva invitación.", tone: "error" },
  "contrasena-actualizada": { text: "Tu contraseña se actualizó. Ya puedes entrar con la nueva.", tone: "success" },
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
      <AuthCard title="Cuenta inactiva" description={notices.inactiva.text}>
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
      description={
        notice ? (
          <span role={notice.tone === "error" ? "alert" : "status"} className={notice.tone === "error" ? "text-danger" : "text-success"}>
            {notice.text}
          </span>
        ) : (
          "Entra con la cuenta que te asignó la administración."
        )
      }
    >
      <LoginForm />
      <p className="mt-3 text-center">
        <Link
          href="/panel/forgot-password"
          className="inline-flex min-h-11 items-center px-2 text-xs text-ink/60 underline-offset-4 hover:text-wine hover:underline"
        >
          ¿Olvidaste tu contraseña?
        </Link>
      </p>
    </AuthCard>
  );
}
