/**
 * Modo demo: habilita "Datos de prueba" para revisión local.
 *
 * - NEXT_PUBLIC_DEMO_MODE=true  → activo siempre.
 * - NEXT_PUBLIC_DEMO_MODE=false → inactivo siempre.
 * - Sin definir → activo solo en desarrollo (`next dev`).
 *
 * Con el modo demo inactivo la web muestra estados vacíos y el panel
 * indica que la conexión a datos reales está pendiente (Fase 2).
 */
const flag = process.env.NEXT_PUBLIC_DEMO_MODE;

export const isDemoMode: boolean =
  flag === "true" ? true : flag === "false" ? false : process.env.NODE_ENV !== "production";

export const DEMO_LABEL = "Datos de prueba";
export const DEMO_MODE_LABEL = "MODO DEMO — DATOS DE PRUEBA";
export const NEXT_PHASE_LABEL = "Disponible en una siguiente fase";
