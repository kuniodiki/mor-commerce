import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { infoNav, siteConfig, storeNav, whatsappHref } from "@/config/site";

export function SiteFooter() {
  const year = new Date().getFullYear();
  const { instagram, facebook, whatsappDisplay } = siteConfig.contact;
  const wa = whatsappHref();
  const external = "block text-sm text-ivory/80 hover:text-ivory";

  return (
    <footer className="bg-ink text-ivory">
      <div className="container-site grid gap-12 py-16 sm:grid-cols-2 md:py-20 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-6">
          {/* Fondo negro → logo blanco original */}
          <Logo tone="light" size="lg" />
          <p className="max-w-xs font-display text-2xl leading-snug text-ivory/85">{siteConfig.tagline}</p>
        </div>
        <nav aria-label="Catálogo (pie)" className="space-y-3">
          <p className="label-caps text-ivory/45">Catálogo</p>
          {storeNav.map((item) => (
            <Link key={item.href} href={item.href} className={external}>
              {item.label}
            </Link>
          ))}
        </nav>
        <nav aria-label="Información (pie)" className="space-y-3">
          <p className="label-caps text-ivory/45">Información</p>
          {infoNav.map((item) => (
            <Link key={item.href} href={item.href} className={external}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="space-y-3">
          <p className="label-caps text-ivory/45">Síguenos</p>
          {wa ? (
            <a href={wa} target="_blank" rel="noopener noreferrer" className={external}>
              WhatsApp · {whatsappDisplay}
            </a>
          ) : null}
          <a href={instagram.url} target="_blank" rel="noopener noreferrer" className={external}>
            Instagram · {instagram.handle}
          </a>
          <a href={facebook.url} target="_blank" rel="noopener noreferrer" className={external}>
            Facebook · {facebook.label}
          </a>
        </div>
      </div>
      <div className="border-t border-ivory/10">
        <div className="container-site flex flex-col gap-2 py-6 text-[0.6875rem] text-ivory/45 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {siteConfig.name} · {siteConfig.contact.website}
          </p>
          <p>Versión de trabajo · revisión local</p>
        </div>
      </div>
    </footer>
  );
}
