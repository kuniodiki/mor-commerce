import type { Metadata } from "next";
import { AuthCard } from "@/components/panel/auth/auth-card";
import { InviteCallback } from "@/components/panel/auth/invite-callback";

export const metadata: Metadata = { title: "Invitación", referrer: "no-referrer" };

/** Destino de los enlaces de invitación (plantilla estándar de Supabase). */
export default function InviteCallbackPage() {
  return (
    <AuthCard title="Acceso a MÓR">
      <InviteCallback />
    </AuthCard>
  );
}
