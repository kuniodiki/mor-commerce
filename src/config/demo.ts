/**
 * Origen de datos de la aplicación. NUNCA se mezclan fuentes.
 *
 *   demo      → datos ficticios de src/data/demo ("Datos de prueba"). Panel sin login.
 *   supabase  → Supabase (desarrollo): Auth real, RLS, catálogo real.
 *   none      → sin datos: web con estados vacíos, panel indica conexión pendiente.
 *
 * Se elige con NEXT_PUBLIC_DATA_SOURCE. Si no se define:
 *   - Supabase configurado (URL + publishable key) → "supabase"
 *   - `next dev` sin Supabase                      → "demo"
 *   - build/start de producción sin Supabase       → "none"
 */
export type DataSource = "demo" | "supabase" | "none";

const explicit = process.env.NEXT_PUBLIC_DATA_SOURCE;
const supabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);

export const dataSource: DataSource =
  explicit === "demo" || explicit === "supabase" || explicit === "none"
    ? explicit
    : supabaseConfigured
      ? "supabase"
      : process.env.NODE_ENV !== "production"
        ? "demo"
        : "none";

export const isDemoMode = dataSource === "demo";
export const isSupabaseMode = dataSource === "supabase";

export const DEMO_LABEL = "Datos de prueba";
export const DEMO_MODE_LABEL = "MODO DEMO — DATOS DE PRUEBA";
export const NEXT_PHASE_LABEL = "Disponible en una siguiente fase";
