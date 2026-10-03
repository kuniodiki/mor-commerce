import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "@/types/database.types";
import { assertSupabaseEnv, supabasePublishableKey, supabaseUrl } from "./env";

/**
 * Cliente de SERVIDOR con la sesión del usuario (cookies). Las consultas se
 * ejecutan como ese usuario: RLS decide qué filas ve y qué puede escribir.
 * Crear uno nuevo en cada request; no guardarlo en variables globales.
 */
export async function createClient() {
  assertSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Llamado desde un Server Component: lo ignora porque src/proxy.ts
          // refresca la sesión en las rutas del panel.
        }
      },
    },
  });
}

/**
 * Cliente ANÓNIMO sin cookies para la web pública. Siempre consulta como
 * `anon`, aunque haya sesión: garantiza que la tienda solo vea la superficie
 * pública (RLS) y permite renderizado estático.
 */
export function createPublicClient() {
  assertSupabaseEnv();
  return createSupabaseClient<Database>(supabaseUrl, supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
