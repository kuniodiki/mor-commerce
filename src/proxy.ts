import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { isSupabaseMode } from "@/config/demo";
import { updateSession } from "@/lib/supabase/proxy";

/**
 * Proxy (Next.js 16, antes "middleware"). Responsabilidad mínima:
 * refrescar la sesión de Supabase en /panel y redirigir al acceso si no hay
 * sesión. La web pública no pasa por aquí. No es la autorización del sistema.
 */
export async function proxy(request: NextRequest) {
  if (!isSupabaseMode) return NextResponse.next();
  return updateSession(request);
}

export const config = {
  matcher: ["/panel", "/panel/:path*"],
};
