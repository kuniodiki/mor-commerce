import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { infoNav, siteConfig, storeNav } from "@/config/site";

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="bg-ink text-ivory">
      <div className="container-site grid gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr] md:py-20">
        <div className="space-y-6">
          <Logo tone="light" size="md" />
          <p className="max-w-xs font-display text-2xl leading-snug text-ivory/85">
            Haz que el look sea tuyo.
          </p>
        </div>
        <nav aria-label="Catálogo (pie)" className="space-y-3">
          <p className="label-caps text-ivory/45">Catálogo</p>
          {storeNav.map((item) => (
            <Link key={item.href} href={item.href} className="block text-sm text-ivory/80 hover:text-ivory">
              {item.label}
            </Link>
          ))}
        </nav>
        <nav aria-label="Información (pie)" className="space-y-3">
          <p className="label-caps text-ivory/45">Información</p>
          {infoNav.map((item) => (
            <Link key={item.href} href={item.href} className="block text-sm text-ivory/80 hover:text-ivory">
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="border-t border-ivory/10">
        <div className="container-site flex flex-col gap-2 py-6 text-[0.6875rem] text-ivory/45 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {siteConfig.name}
          </p>
          <span aria-hidden className="hidden h-px w-10 bg-gold/60 sm:block" />
          <p>Versión de trabajo · revisión local</p>
        </div>
      </div>
    </footer>
  );
}
