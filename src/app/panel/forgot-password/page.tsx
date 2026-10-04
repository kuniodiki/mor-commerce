import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/panel/auth/auth-card";
import { ForgotPasswordForm } from "@/components/panel/auth/auth-forms";
import { isSupabaseMode } from "@/config/demo";

export const metadata: Metadata = { title: "Recuperar contraseña" };

const notices: Record<string, string> = {
  "enlace-invalido": "El enlace no es válido o expiró. Solicita uno nuevo y ábrelo en este mismo navegador.",
};

/** "Olvidé mi contraseña": solo pide el correo. No existe registro público. */
export default async function ForgotPasswordPage(props: PageProps<"/panel/forgot-password">) {
  if (!isSupabaseMode) redirect("/panel");
  const { estado } = await props.searchParams;
  const notice = typeof estado === "string" ? notices[estado] : undefined;

  return (
    <AuthCard
      title="Recuperar contraseña"
      description={
        notice ? <span className="text-danger">{notice}</span> : "Escribe el correo de tu cuenta y te enviaremos un enlace."
      }
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
