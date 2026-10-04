import "server-only";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

/**
 * Recuperación de contraseña (Supabase Auth). Sin tokens propios.
 *
 * Una sesión es "de recuperación" cuando su método de autenticación más
 * reciente (`amr` del JWT, validado con getClaims) proviene de un enlace de
 * correo (`otp` / `recovery`) y es reciente. Un inicio de sesión normal tiene
 * `amr = password` y NO puede usar /panel/reset-password (para eso existe
 * "Mi cuenta → Cambiar contraseña").
 */
const RECOVERY_METHODS = new Set(["otp", "recovery"]);
/** Ventana para definir la nueva contraseña tras abrir el enlace. */
export const RECOVERY_WINDOW_SECONDS = 30 * 60;
/** Tolerancia de reloj entre servidor y Supabase. */
const CLOCK_SKEW_SECONDS = 120;

type AmrEntry = { method?: string; timestamp?: number };

export function isRecentRecoveryAmr(amr: unknown, nowSeconds = Math.floor(Date.now() / 1000)): boolean {
  if (!Array.isArray(amr) || amr.length === 0) return false;
  const latest = (amr as AmrEntry[])
    .filter((e) => typeof e?.timestamp === "number")
    .sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0))[0];
  if (!latest?.method || !RECOVERY_METHODS.has(latest.method)) return false;
  return nowSeconds - (latest.timestamp ?? 0) <= RECOVERY_WINDOW_SECONDS + CLOCK_SKEW_SECONDS;
}

/** Sesión de recuperación válida (verificada en servidor) o null. */
export async function getRecoverySession(): Promise<{ userId: string; email: string | null } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  if (!isRecentRecoveryAmr(claims.amr)) return null;
  return { userId: claims.sub, email: (claims.email as string | undefined) ?? null };
}

/**
 * URL base del sitio para los enlaces de correo. Usa NEXT_PUBLIC_SITE_URL;
 * si no está definida, el origen de la petición (nunca un dominio fijo).
 */
export async function siteBaseUrl(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
