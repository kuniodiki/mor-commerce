import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database.types";
import { assertSupabaseEnv, supabasePublishableKey, supabaseUrl } from "./env";

/**
 * Cliente de NAVEGADOR (Client Components). Sesión en cookies gestionadas por
 * @supabase/ssr; no se usa localStorage para autenticación.
 */
export function createClient() {
  assertSupabaseEnv();
  return createBrowserClient<Database>(supabaseUrl, supabasePublishableKey);
}
