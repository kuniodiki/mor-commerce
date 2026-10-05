import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { dataSource } from "@/config/demo";
import { createClient } from "@/lib/supabase/server";
import { toLocation, toRole } from "@/lib/supabase/mappers";
import type { Enums } from "@/types/database.types";
import type { Location, Role } from "@/types/domain";

/**
 * Sesión del panel verificada en SERVIDOR.
 *
 * - getClaims() valida la firma del JWT (no confía en la cookie a ciegas).
 * - El perfil y las ubicaciones se leen con la sesión del usuario: RLS
 *   devuelve solo lo que le corresponde.
 * - Esto NO sustituye a RLS: cada consulta/mutación sigue protegida en la base.
 */
export interface StaffSession {
  userId: string;
  email: string | null;
  displayName: string;
  role: Role;
  dbRole: Enums<"app_role">;
  active: boolean;
  /** Ubicaciones autorizadas (admin: todas). */
  locations: Location[];
}

export const getAuthUser = cache(async (): Promise<{ userId: string; email: string | null } | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { userId: data.claims.sub, email: (data.claims.email as string | undefined) ?? null };
});

export const getStaffSession = cache(async (): Promise<StaffSession | null> => {
  const user = await getAuthUser();
  if (!user) return null;

  const supabase = await createClient();
  // Perfil y ubicaciones en paralelo (son independientes). Para un usuario
  // inactivo RLS no devuelve ubicaciones (has_location exige perfil activo) y,
  // además, se descartan abajo.
  const [profileRes, locationsRes] = await Promise.all([
    supabase.from("profiles").select("id, display_name, role, active").eq("id", user.userId).maybeSingle(),
    supabase.from("locations").select("*").order("name"),
  ]);
  const { data: profile, error } = profileRes;

  if (error || !profile) return null;

  const locationRows = profile.active ? locationsRes.data : [];

  return {
    userId: user.userId,
    email: user.email,
    displayName: profile.display_name,
    role: toRole(profile.role),
    dbRole: profile.role,
    active: profile.active,
    locations: (locationRows ?? []).map(toLocation),
  };
});

/** Exige sesión válida y perfil ACTIVO. Si no, redirige al acceso. */
export async function requireStaff(): Promise<StaffSession> {
  const user = await getAuthUser();
  if (!user) redirect("/panel/login");

  const session = await getStaffSession();
  if (!session || !session.active) redirect("/panel/login?estado=inactiva");
  return session;
}

/** Exige admin activo. Para páginas: redirige; las mutaciones deben usar assertAdmin. */
export async function requireAdmin(): Promise<StaffSession> {
  const session = await requireStaff();
  if (session.dbRole !== "admin") redirect("/panel?acceso=denegado");
  return session;
}

/** Roles que gestionan el catálogo (productos, variantes, fotos, publicación). */
const CATALOG_MANAGER_ROLES = new Set<Enums<"app_role">>(["admin", "operation"]);
/** Recepción física de compras (Fase 3B): admin y operation; la base valida además la ubicación. */
const RECEIVER_ROLES = new Set<Enums<"app_role">>(["admin", "operation"]);

export async function requireReceiver(): Promise<StaffSession> {
  const session = await requireStaff();
  if (!RECEIVER_ROLES.has(session.dbRole)) redirect("/panel?acceso=denegado");
  return session;
}

export async function assertReceiver(): Promise<StaffSession> {
  const session = await getStaffSession();
  if (!session || !session.active || !RECEIVER_ROLES.has(session.dbRole)) throw new Error("No autorizado");
  return session;
}

/** Páginas del editor de catálogo: admin u operation activos. */
export async function requireCatalogManager(): Promise<StaffSession> {
  const session = await requireStaff();
  if (!CATALOG_MANAGER_ROLES.has(session.dbRole)) redirect("/panel?acceso=denegado");
  return session;
}

/** Server Actions de catálogo: lanza si no es admin u operation activo (RLS también lo exige). */
export async function assertCatalogManager(): Promise<StaffSession> {
  const session = await getStaffSession();
  if (!session || !session.active || !CATALOG_MANAGER_ROLES.has(session.dbRole)) {
    throw new Error("No autorizado");
  }
  return session;
}

/** Para Server Actions: lanza en lugar de redirigir (la base también lo rechazaría por RLS). */
export async function assertAdmin(): Promise<StaffSession> {
  const session = await getStaffSession();
  if (!session || !session.active || session.dbRole !== "admin") {
    throw new Error("No autorizado");
  }
  return session;
}

/**
 * Guardia por página del panel. Los layouts no se re-ejecutan al navegar entre
 * páginas hijas, por eso cada página vuelve a verificar la sesión en servidor
 * (en modo supabase). En demo no hace nada.
 */
export async function guardPanelPage(): Promise<void> {
  if (dataSource === "supabase") await requireStaff();
}
