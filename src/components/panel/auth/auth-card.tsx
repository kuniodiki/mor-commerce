import type { ReactNode } from "react";
import { Logo } from "@/components/ui/logo";

/** Contenedor de las pantallas de acceso del panel. */
export function AuthCard({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-ivory px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-10 flex justify-center">
          <Logo size="md" priority />
        </div>
        <div className="rounded-md bg-surface p-6 shadow-panel sm:p-8">
          <h1 className="font-display text-3xl">{title}</h1>
          {description ? <div className="mt-2 text-sm text-ink/65">{description}</div> : null}
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-6 text-center text-xs text-ink/50">Acceso privado por invitación.</p>
      </div>
    </main>
  );
}
