import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { supabaseUrl } from "./env";

/**
 * Cliente PRIVILEGIADO (clave secreta, omite RLS). SOLO servidor.
 *
 * Uso permitido: operaciones administrativas que requieren la Admin API de
 * Auth (p. ej. invitar usuarios), siempre DESPUÉS de verificar en servidor que
 * quien lo solicita es admin activo (requireAdmin en src/lib/auth/session.ts).
 * Nunca importar desde Client Components; `server-only` rompe el build si ocurre.
 */
export function createAdminClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !secretKey) {
    throw new Error("Falta SUPABASE_SECRET_KEY (server-only) para operaciones administrativas.");
  }
  return createClient<Database>(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
