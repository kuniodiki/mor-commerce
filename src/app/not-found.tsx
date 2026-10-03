import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
      <Link href="/" aria-label="MÓR — inicio" className="mb-6">
        <Logo size="md" />
      </Link>
      <span aria-hidden className="h-px w-12 bg-wine" />
      <p className="label-caps text-wine">404</p>
      <h1 className="font-display text-5xl">Esta página no existe</h1>
      <p className="max-w-sm text-sm text-ink/60">Puede que la pieza aún no esté publicada o que el enlace haya cambiado.</p>
      <ButtonLink href="/" size="lg-caps">
        Volver al inicio
      </ButtonLink>
    </main>
  );
}
