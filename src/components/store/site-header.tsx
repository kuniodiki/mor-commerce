"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/ui/logo";
import { infoNav, storeNav } from "@/config/site";
import { cn } from "@/lib/cn";

export function SiteHeader() {
  const pathname = usePathname();
  // El menú queda asociado a la ruta donde se abrió: al navegar se cierra solo.
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const open = menuPath === pathname;

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const linkClass = (href: string) =>
    cn(
      "relative py-1 text-[0.75rem] font-medium uppercase tracking-[0.16em] transition-colors hover:text-wine",
      pathname === href && "text-wine after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:bg-wine",
    );

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-ink/10 bg-ivory/95 backdrop-blur supports-[backdrop-filter]:bg-ivory/85">
        <div className="container-site grid h-16 grid-cols-[1fr_auto_1fr] items-center md:h-20">
          <div className="flex items-center">
            <button
              type="button"
              className="-ml-2 inline-flex size-11 items-center justify-center lg:hidden"
              aria-label={open ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={open}
              aria-controls="menu-movil"
              onClick={() => setMenuPath(open ? null : pathname)}
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
            <nav aria-label="Catálogo" className="hidden items-center gap-7 lg:flex">
              {storeNav.map((item) => (
                <Link key={item.href} href={item.href} className={linkClass(item.href)}>
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
  
          <Link href="/" aria-label="MÓR — inicio" className="justify-self-center">
            <Logo size="sm" priority className="md:h-11" />
          </Link>
  
          <nav aria-label="Información" className="hidden items-center justify-end gap-7 lg:flex">
            {infoNav.map((item) => (
              <Link key={item.href} href={item.href} className={linkClass(item.href)}>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex justify-end lg:hidden">
            <Link href="/contacto" className="label-caps py-3 text-[0.625rem]">
              Contacto
            </Link>
          </div>
        </div>
      </header>

      {/* Fuera del <header>: su backdrop-filter convertiría al header en el
          contenedor de los elementos `fixed` y el menú quedaría con altura 0. */}
      {open ? (
        <div
          id="menu-movil"
          role="dialog"
          aria-modal="true"
          aria-label="Menú"
          className="fixed inset-0 z-50 overflow-y-auto bg-ivory lg:hidden"
        >
          <div className="container-site grid h-16 grid-cols-[1fr_auto_1fr] items-center border-b border-ink/10">
            <button
              type="button"
              className="-ml-2 inline-flex size-11 items-center justify-center"
              aria-label="Cerrar menú"
              onClick={() => setMenuPath(null)}
            >
              <X className="size-5" />
            </button>
            <Link href="/" aria-label="MÓR — inicio" onClick={() => setMenuPath(null)} className="justify-self-center">
              <Logo size="sm" />
            </Link>
            <span />
          </div>
          <nav aria-label="Menú" className="container-site flex flex-col pb-12 pt-8">
            <p className="label-caps mb-4 text-ink/50">Catálogo</p>
            {storeNav.map((item, i) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuPath(null)}
                className="flex items-baseline gap-4 border-b border-ink/10 py-4 font-display text-4xl"
              >
                <span className="font-sans text-[0.625rem] tracking-[0.2em] text-ink/40">0{i + 1}</span>
                {item.label}
              </Link>
            ))}
            <p className="label-caps mb-2 mt-10 text-ink/50">Información</p>
            <div className="grid grid-cols-2 gap-x-6">
              {infoNav.map((item) => (
                <Link key={item.href} href={item.href} onClick={() => setMenuPath(null)} className="py-3 text-sm">
                  {item.label}
                </Link>
              ))}
            </div>
          </nav>
        </div>
      ) : null}
    </>
  );
}
