import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Destino del enlace "Restablecer contraseña" de Supabase Auth.
 *
 * - Flujo normal (plantilla estándar {{ .ConfirmationURL }} + PKCE de
 *   @supabase/ssr): Supabase verifica el enlace y redirige aquí con `?code=…`;
 *   se canjea por una sesión usando el verificador guardado en la cookie del
 *   navegador que pidió la recuperación.
 * - Plantilla personalizada: `?token_hash=…&type=recovery` → verifyOtp.
 *
 * Éxito → /panel/reset-password (la URL final no lleva tokens).
 * Fallo o enlace caducado → /panel/forgot-password?estado=enlace-invalido.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");

  const supabase = await createClient();
  let ok = false;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  } else if (tokenHash && type === "recovery") {
    const { error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
    ok = !error;
  }

  const target = ok ? "/panel/reset-password" : "/panel/forgot-password?estado=enlace-invalido";
  const response = NextResponse.redirect(new URL(target, origin));
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
