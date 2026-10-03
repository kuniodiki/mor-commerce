import { PanelProvider } from "@/components/panel/panel-context";
import { PanelShell } from "@/components/panel/panel-shell";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { dataSource } from "@/config/demo";
import { requireStaff } from "@/lib/auth/session";
import { getPanelSnapshot } from "@/lib/data/operations";
import { ROLE_PERMISSIONS, permissionsFor } from "@/lib/permissions";
import { getLivePanelSnapshot } from "@/lib/data/operations-live";

/**
 * Área protegida del panel.
 *
 * supabase → requireStaff() valida sesión (getClaims) y perfil ACTIVO en el
 *            servidor en cada request; sin sesión redirige a /panel/login.
 *            Los datos se leen con la sesión del usuario (RLS).
 * demo     → panel de demostración con datos ficticios, sin login.
 * none     → aviso: sin fuente de datos configurada.
 */
export default async function PanelAppLayout({ children }: { children: React.ReactNode }) {
  if (dataSource === "supabase") {
    const session = await requireStaff();
    const data = await getLivePanelSnapshot(session);
    return (
      <PanelProvider
        data={data}
        live={{ userId: session.userId, displayName: session.displayName, email: session.email, role: session.role }}
        permissions={permissionsFor(session.role)}
      >
        <PanelShell>{children}</PanelShell>
      </PanelProvider>
    );
  }

  if (dataSource === "demo") {
    const data = await getPanelSnapshot();
    return (
      <PanelProvider data={data} permissions={ROLE_PERMISSIONS}>
        <PanelShell>{children}</PanelShell>
      </PanelProvider>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
      <Logo size="md" />
      <h1 className="font-display text-4xl">Panel privado</h1>
      <p className="max-w-sm text-sm text-ink/65">
        No hay una fuente de datos configurada. Define las variables de Supabase en el entorno para habilitar el
        acceso con cuenta propia.
      </p>
      <ButtonLink href="/" variant="outline">
        Volver al sitio
      </ButtonLink>
    </main>
  );
}
