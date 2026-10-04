import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, supabasePublishableKey, supabaseUrl } from "./env";

/** Rutas del panel accesibles sin sesión. */
const PUBLIC_PANEL_PATHS = ["/panel/login", "/panel/auth", "/panel/forgot-password", "/panel/reset-password"];

/**
 * Refresca la sesión de Supabase (cookies) y hace una comprobación OPTIMISTA:
 * sin sesión → /panel/login. No consulta tablas ni decide permisos: la
 * autorización real está en el servidor (src/lib/auth/session.ts) y en RLS.
 * Patrón oficial @supabase/ssr para Next.js 16 (proxy).
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!isSupabaseConfigured) return response;

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // No ejecutar código entre createServerClient y getClaims() (recomendación oficial).
  const { data } = await supabase.auth.getClaims();
  const hasSession = Boolean(data?.claims);

  const { pathname } = request.nextUrl;
  const isPublicPanelPath = PUBLIC_PANEL_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!hasSession && !isPublicPanelPath) {
    const url = request.nextUrl.clone();
    url.pathname = "/panel/login";
    url.search = "";
    const redirect = NextResponse.redirect(url);
    // Conservar cookies que Supabase haya actualizado.
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  return response;
}
