"use client";

import {
  ArrowLeftRight,
  Boxes,
  ExternalLink,
  Home,
  LogOut,
  MoreHorizontal,
  PackageCheck,
  Receipt,
  Settings,
  ShoppingBag,
  Store,
  Tag,
  Truck,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Logo } from "@/components/ui/logo";
import { DEMO_MODE_LABEL } from "@/config/demo";
import { panelNav, type PanelIcon } from "@/config/panel-nav";
import { signOut } from "@/lib/auth/actions";
import { cn } from "@/lib/cn";
import { ROLE_LABELS } from "@/lib/roles";
import type { Role } from "@/types/domain";
import { usePanel } from "./panel-context";

const icons: Record<PanelIcon, LucideIcon> = {
  home: Home,
  sale: ShoppingBag,
  receipt: Receipt,
  tag: Tag,
  boxes: Boxes,
  truck: Truck,
  arrows: ArrowLeftRight,
  settings: Settings,
  package: PackageCheck,
  store: Store,
};

function isActive(pathname: string, href: string) {
  return href === "/panel" ? pathname === "/panel" : pathname.startsWith(href);
}

export function PanelShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { can, mode } = usePanel();
  const [moreAt, setMoreAt] = useState<string | null>(null);
  const moreOpen = moreAt === pathname;

  const items = panelNav.filter((i) => can(i.permission));
  const primary = items.filter((i) => i.mobilePrimary);
  const secondary = items.filter((i) => !i.mobilePrimary);

  return (
    <div className="min-h-dvh bg-ivory-soft lg:grid lg:grid-cols-[15rem_1fr]">
      {/* Barra lateral (escritorio) */}
      <aside className="sticky top-0 hidden h-dvh flex-col bg-ink text-ivory lg:flex">
        <div className="flex h-20 items-center px-6">
          <Link href="/panel" aria-label="Panel MÓR — inicio">
            <Logo tone="light" size="sm" priority />
          </Link>
        </div>
        <nav aria-label="Panel" className="flex-1 space-y-0.5 px-3 py-4">
          {items.map((item) => {
            const Icon = icons[item.icon];
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center gap-3 rounded-sm px-3 text-sm transition-colors",
                  active ? "bg-ivory/10 text-ivory" : "text-ivory/65 hover:bg-ivory/5 hover:text-ivory",
                )}
              >
                <Icon aria-hidden className={cn("size-4", active && "text-gold")} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-ivory/10 p-4">
          <Link href="/" className="flex items-center gap-2 text-xs text-ivory/55 hover:text-ivory">
            <ExternalLink aria-hidden className="size-3.5" /> Ver sitio público
          </Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        {mode === "demo" ? (
          <div role="note" className="bg-wine px-4 py-1.5 text-center text-[0.6875rem] font-semibold tracking-[0.14em] text-ivory">
            {DEMO_MODE_LABEL}
          </div>
        ) : null}
        <TopBar />
        <main id="contenido" className="flex-1 px-4 pb-28 pt-5 md:px-8 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Barra inferior (móvil/tablet) */}
      <nav
        aria-label="Panel (móvil)"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${primary.length + (secondary.length ? 1 : 0)}, minmax(0, 1fr))` }}>
          {primary.map((item) => {
            const Icon = icons[item.icon];
            const active = isActive(pathname, item.href);
            const isSale = item.icon === "sale";
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-16 flex-col items-center justify-center gap-1 text-[0.625rem] font-medium",
                    active ? "text-wine" : "text-ink/60",
                  )}
                >
                  <span
                    className={cn(
                      "flex items-center justify-center",
                      isSale ? "size-8 rounded-full bg-wine text-ivory" : "size-6",
                    )}
                  >
                    <Icon aria-hidden className={isSale ? "size-4" : "size-5"} />
                  </span>
                  {isSale ? "Venta" : item.label}
                </Link>
              </li>
            );
          })}
          {secondary.length ? (
            <li>
              <button
                type="button"
                aria-expanded={moreOpen}
                onClick={() => setMoreAt(moreOpen ? null : pathname)}
                className={cn(
                  "flex h-16 w-full flex-col items-center justify-center gap-1 text-[0.625rem] font-medium",
                  secondary.some((i) => isActive(pathname, i.href)) ? "text-wine" : "text-ink/60",
                )}
              >
                <MoreHorizontal aria-hidden className="size-5" />
                Más
              </button>
            </li>
          ) : null}
        </ul>
      </nav>

      {moreOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Más secciones">
          <button type="button" aria-label="Cerrar" className="absolute inset-0 bg-ink/40" onClick={() => setMoreAt(null)} />
          <div className="absolute inset-x-0 bottom-0 rounded-t-lg bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-sheet">
            <div className="mb-2 flex items-center justify-between">
              <p className="label-caps text-ink/55">Más secciones</p>
              <button type="button" onClick={() => setMoreAt(null)} className="flex size-10 items-center justify-center" aria-label="Cerrar">
                <X className="size-5" />
              </button>
            </div>
            <ul className="divide-y divide-ink/10">
              {secondary.map((item) => {
                const Icon = icons[item.icon];
                return (
                  <li key={item.href}>
                    <Link href={item.href} onClick={() => setMoreAt(null)} className="flex h-14 items-center gap-3 text-base">
                      <Icon aria-hidden className="size-5 text-ink/60" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
              <li>
                <Link href="/" className="flex h-14 items-center gap-3 text-base text-ink/60">
                  <ExternalLink aria-hidden className="size-5" /> Ver sitio público
                </Link>
              </li>
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function TopBar() {
  const { mode, role, setRole, user, allowedLocations, activeLocation, setActiveLocationId } = usePanel();

  return (
    <header className="sticky top-0 z-30 border-b border-ink/10 bg-surface/95 backdrop-blur">
      <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 md:px-8">
        <Link href="/panel" className="lg:hidden" aria-label="Panel MÓR — inicio">
          <Logo size="xs" priority />
        </Link>

        <div className="ml-auto flex items-center gap-2 text-xs">
          <label className="flex items-center gap-1.5">
            <span className="hidden text-ink/55 sm:inline">Ubicación</span>
            <select
              value={activeLocation?.id ?? ""}
              onChange={(e) => setActiveLocationId(e.target.value)}
              disabled={allowedLocations.length <= 1}
              className="h-9 rounded-sm border border-ink/15 bg-surface px-2 text-xs font-medium disabled:opacity-100"
              aria-label="Ubicación activa"
            >
              {allowedLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          {mode === "demo" ? (
          <label className="flex items-center gap-1.5">
            <span className="hidden text-ink/55 sm:inline">Vista de rol</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className="h-9 rounded-sm border border-dashed border-wine/50 bg-surface px-2 text-xs font-medium text-wine"
              aria-label="Vista previa de rol (demo, no es seguridad real)"
              title="Vista previa de rol — demo, no es seguridad real"
            >
              {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </label>
          ) : (
            <form action={signOut}>
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-ink/15 px-2.5 font-medium hover:border-ink/40"
              >
                <LogOut aria-hidden className="size-3.5" /> Salir
              </button>
            </form>
          )}
        </div>
        <p className="w-full text-right text-[0.6875rem] text-ink/50 sm:w-auto">
          {user?.name ?? "—"} ·{" "}
          {mode === "demo" ? <span className="italic">usuario demo</span> : ROLE_LABELS[role]}
        </p>
      </div>
    </header>
  );
}
