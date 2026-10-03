import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Enlaces de correo de Supabase Auth procesados en SERVIDOR:
 *   - plantilla personalizada: /panel/auth/confirm?token_hash=…&type=invite|recovery
 *   - flujo PKCE: /panel/auth/confirm?code=…
 * Con la plantilla estándar ({{ .ConfirmationURL }}) la sesión llega en el
 * fragmento `#` y la procesa /panel/auth/callback (cliente).
 * Ver docs/SECURITY.md §Invitaciones.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/panel/cuenta/contrasena", origin));
  }

  if (tokenHash && type && ["invite", "recovery", "email"].includes(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      const next = type === "invite" || type === "recovery" ? "/panel/cuenta/contrasena" : "/panel";
      return NextResponse.redirect(new URL(next, origin));
    }
  }

  return NextResponse.redirect(new URL("/panel/login?estado=enlace-invalido", origin));
}
