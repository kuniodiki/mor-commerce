import type { Metadata } from "next";
import { PanelProvider } from "@/components/panel/panel-context";
import { PanelShell } from "@/components/panel/panel-shell";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { isDemoMode } from "@/config/demo";
import { getPanelSnapshot } from "@/lib/data/operations";

export const metadata: Metadata = {
  title: { default: "Panel", template: "%s · Panel MÓR" },
  robots: { index: false, follow: false },
};

/**
 * /panel — Fase 1: solo demo local.
 * Fase 2: verificar sesión en servidor (Supabase Auth) y redirigir a acceso
 * si no existe. Este layout NO protege nada todavía.
 */
export default async function PanelLayout({ children }: LayoutProps<"/panel">) {
  if (!isDemoMode) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
        <Logo size="md" />
        <h1 className="font-display text-4xl">Panel privado</h1>
        <p className="max-w-sm text-sm text-ink/65">
          El acceso con cuenta propia y la conexión a datos reales se habilitan en la Fase 2. Este entorno no tiene
          datos de prueba activos.
        </p>
        <ButtonLink href="/" variant="outline">
          Volver al sitio
        </ButtonLink>
      </main>
    );
  }

  const data = await getPanelSnapshot();
  return (
    <PanelProvider data={data}>
      <PanelShell>{children}</PanelShell>
    </PanelProvider>
  );
}
