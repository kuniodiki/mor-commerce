import "server-only";
/**
 * Directorio de usuarios para administración. Usa la RPC admin_list_users
 * (verifica admin activo en la base) con la sesión del usuario: nunca la
 * clave secreta. Los correos viven en auth.users y solo llegan al admin.
 */
import { toRole } from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";
import type { Enums } from "@/types/database.types";
import type { Role } from "@/types/domain";

export type ManagedUserStatus = "activo" | "inactivo" | "invitacion-pendiente";

export interface ManagedUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  dbRole: Enums<"app_role">;
  active: boolean;
  locationIds: string[];
  status: ManagedUserStatus;
  /** Invitado pero sin aceptar todavía (no ha confirmado el correo). */
  pendingInvite: boolean;
  /** Estado incompleto detectado (p. ej. activo sin ubicaciones): requiere revisión. */
  needsReview: string | null;
  lastSignInAt: string | null;
}

export async function listManagedUsers(): Promise<ManagedUser[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_users");
  if (error) throw new Error(`No se pudo cargar el directorio de usuarios: ${error.message}`);

  return (data ?? []).map((u) => {
    const pendingInvite = Boolean(u.invited_at) && !u.email_confirmed_at;
    const isAdmin = u.role === "admin";
    const needsReview =
      !isAdmin && u.active && u.location_ids.length === 0
        ? "Activo sin ubicaciones asignadas"
        : !isAdmin && !u.active && pendingInvite && u.location_ids.length === 0
          ? "Invitación incompleta: falta rol/ubicaciones"
          : null;
    return {
      id: u.id,
      email: u.email,
      name: u.display_name,
      role: toRole(u.role),
      dbRole: u.role,
      active: u.active,
      locationIds: u.location_ids,
      status: pendingInvite ? "invitacion-pendiente" : u.active ? "activo" : "inactivo",
      pendingInvite,
      needsReview,
      lastSignInAt: u.last_sign_in_at,
    };
  });
}
