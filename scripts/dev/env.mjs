/**
 * Carga de entorno para scripts de DESARROLLO.
 * Lee .env.local (y .env.test.local si existe) sin imprimir valores.
 * Se niega a continuar si el entorno no está marcado explícitamente como
 * desarrollo: estos scripts nunca deben apuntar a producción.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";

export function loadDevEnv({ requireSecret = false, requireTestUsers = false } = {}) {
  for (const file of [".env.local", ".env.test.local"]) {
    const path = resolve(process.cwd(), file);
    if (existsSync(path)) process.loadEnvFile(path);
  }

  if (process.env.MOR_SUPABASE_ENV !== "development") {
    fail("MOR_SUPABASE_ENV debe ser 'development' en .env.local. Estos scripts no se ejecutan contra producción.");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    fail("Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en .env.local.");
  }

  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (requireSecret && !secretKey) {
    fail("Falta SUPABASE_SECRET_KEY (server-only) en .env.local.");
  }

  if (requireTestUsers && !process.env.MOR_TEST_ADMIN_EMAIL) {
    fail("No hay usuarios de prueba. Ejecuta primero: npm run test:users");
  }

  return { url, publishableKey, secretKey };
}

export function fail(message) {
  console.error(`✖ ${message}`);
  process.exit(1);
}
