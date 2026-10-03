import { DemoStrip } from "@/components/store/demo-strip";
import { SiteFooter } from "@/components/store/site-footer";
import { SiteHeader } from "@/components/store/site-header";
import { isDemoMode } from "@/config/demo";

/** Catálogo público estático, revalidado cada 5 min (modo supabase). */
export const revalidate = 300;

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      {isDemoMode ? <DemoStrip /> : null}
      <SiteHeader />
      <main id="contenido" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
