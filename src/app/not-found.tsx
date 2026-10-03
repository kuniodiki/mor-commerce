import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
      <span aria-hidden className="h-10 w-px bg-gold" />
      <p className="label-caps text-wine">404</p>
      <h1 className="font-display text-5xl">Esta página no existe</h1>
      <p className="max-w-sm text-sm text-ink/60">Puede que la pieza aún no esté publicada o que el enlace haya cambiado.</p>
      <ButtonLink href="/" size="lg-caps">
        Volver al inicio
      </ButtonLink>
    </main>
  );
}
