"use server";
/**
 * Gestión de usuarios (solo admin).
 *
 * Seguridad:
 *  1. assertAdmin() en servidor en cada acción (las Server Actions son endpoints
 *     públicos: el proxy y la UI no las protegen).
 *  2. Validación de entrada: correo, rol (solo operation/seller), ubicaciones.
 *  3. Cambios de perfil vía RPC con la sesión del admin: la base vuelve a
 *     verificar admin activo, impide tocar administradores y asignar `admin`.
 *  4. La Admin API (clave secreta) solo se usa aquí, en servidor, para invitar
 *     y para compensar una invitación fallida.
 */
import { revalidatePath } from "next/cache";
import { siteConfig } from "@/config/site";
import { assertAdmin } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Enums } from "@/types/database.types";

export interface UserActionResult {
  ok: boolean;
  message: string | null;
  at?: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Validación práctica (RFC 5322 completo no es necesario aquí); Auth vuelve a validar.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ASSIGNABLE_ROLES = ["operation", "seller"] as const;
type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

class InputError extends Error {}

const ok = (message: string): UserActionResult => ({ ok: true, message, at: Date.now() });
const fail = (message: string): UserActionResult => ({ ok: false, message, at: Date.now() });

function parseRole(value: FormDataEntryValue | null): AssignableRole {
  const v = String(value ?? "");
  if ((ASSIGNABLE_ROLES as readonly string[]).includes(v)) return v as AssignableRole;
  throw new InputError("Rol inválido. Desde el panel solo se asigna Operación o Vendedor.");
}

function parseLocationIds(formData: FormData): string[] {
  const ids = [...new Set(formData.getAll("location_ids").map(String))];
  if (ids.some((id) => !UUID.test(id))) throw new InputError("Ubicación inválida.");
  return ids;
}

/** Mensajes de la base (RPC) → texto para el panel. */
function rpcMessage(error: { code?: string; message: string }): string {
  if (error.code === "42501") {
    return error.message.startsWith("No autorizado") ? "No tienes permiso para esta operación." : error.message;
  }
  if (error.code === "22023" || error.code === "P0002") return error.message;
  return "No se pudo guardar. Intenta de nuevo.";
}

async function run(fn: () => Promise<UserActionResult>): Promise<UserActionResult> {
  try {
    await assertAdmin();
    return await fn();
  } catch (error) {
    if (error instanceof InputError) return fail(error.message);
    if (error instanceof Error && error.message === "No autorizado") return fail("No tienes permiso para esta operación.");
    console.error("[usuarios admin]", error);
    return fail("No se pudo completar la operación. Intenta de nuevo.");
  }
}

// -----------------------------------------------------------------------------
// Invitar
// -----------------------------------------------------------------------------

/**
 * Invita a una persona como Operación o Vendedor.
 *
 * Pasos (no existe una transacción entre Auth y la base):
 *   1. Admin API inviteUserByEmail → crea auth.users y envía el correo.
 *      El trigger crea el perfil como `seller` INACTIVO (sin acceso).
 *   2. RPC admin_provision_invited_user (una transacción): nombre, rol,
 *      activo y ubicaciones.
 * Si el paso 2 falla, se COMPENSA borrando la cuenta recién creada (el perfil
 * cae en cascada) para no dejar un usuario a medias; el enlace del correo deja
 * de funcionar. Si la compensación también falla, el usuario queda inactivo
 * y sin ubicaciones (sin acceso) y el panel lo marca "Invitación incompleta".
 */
export async function inviteUser(_prev: UserActionResult, formData: FormData): Promise<UserActionResult> {
  return run(async () => {
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const role = parseRole(formData.get("role"));
    const locationIds = parseLocationIds(formData);

    if (name.length < 1 || name.length > 120) throw new InputError("Escribe el nombre (máximo 120 caracteres).");
    if (!EMAIL.test(email) || email.length > 254) throw new InputError("Correo inválido.");
    if (locationIds.length === 0) throw new InputError("Asigna al menos una ubicación.");

    const supabase = await createClient();

    // Ubicaciones existentes (la RPC también lo valida).
    const { data: locations } = await supabase.from("locations").select("id").in("id", locationIds);
    if ((locations ?? []).length !== locationIds.length) throw new InputError("Alguna ubicación no existe.");

    // Duplicados: el directorio (RPC admin) incluye los correos de auth.users.
    const { data: users, error: listError } = await supabase.rpc("admin_list_users");
    if (listError) return fail(rpcMessage(listError));
    if ((users ?? []).some((u) => u.email?.toLowerCase() === email)) {
      return fail("Ya existe un usuario con ese correo. Gestiona su acceso desde la lista.");
    }

    const admin = createAdminClient();
    const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { display_name: name },
      redirectTo: `${siteConfig.url}/panel/auth/callback`,
    });

    if (inviteError || !invited?.user) {
      const msg = inviteError?.message ?? "";
      if (inviteError?.status === 429 || /rate limit/i.test(msg)) {
        return fail("Supabase alcanzó el límite de envío de correos. Intenta más tarde.");
      }
      if (/not authorized|authorized/i.test(msg)) {
        return fail(
          "El correo de Supabase (sin SMTP propio) solo envía a direcciones autorizadas del equipo. Configura un SMTP propio para invitar a cualquier correo.",
        );
      }
      if (/already been registered|already exists/i.test(msg)) {
        return fail("Ya existe una cuenta con ese correo.");
      }
      console.error("[invitación] Supabase rechazó la invitación:", inviteError?.status, msg);
      return fail("Supabase no aceptó la invitación. Revisa el correo e intenta de nuevo.");
    }

    const newUserId = invited.user.id;
    const { error: provisionError } = await supabase.rpc("admin_provision_invited_user", {
      p_user_id: newUserId,
      p_display_name: name,
      p_role: role as Enums<"app_role">,
      p_location_ids: locationIds,
    });

    if (provisionError) {
      const { error: compensationError } = await admin.auth.admin.deleteUser(newUserId);
      if (compensationError) {
        console.error("[invitación] compensación fallida para", newUserId, compensationError.message);
        revalidatePath("/panel/configuracion");
        return fail(
          "La invitación se envió pero no se pudo asignar el acceso, y no fue posible revertirla. La cuenta quedó sin acceso y aparece como “Invitación incompleta”.",
        );
      }
      return fail(`No se pudo asignar el acceso; la invitación se revirtió. ${rpcMessage(provisionError)}`);
    }

    revalidatePath("/panel/configuracion");
    return ok(
      `Supabase aceptó la invitación para ${email}. Confirma con la persona que el correo llegó (puede tardar o ir a spam).`,
    );
  });
}

// -----------------------------------------------------------------------------
// Rol, estado y ubicaciones de un usuario existente
// -----------------------------------------------------------------------------

export async function updateUserAccess(_prev: UserActionResult, formData: FormData): Promise<UserActionResult> {
  return run(async () => {
    const userId = String(formData.get("user_id") ?? "");
    if (!UUID.test(userId)) throw new InputError("Usuario inválido.");
    const role = parseRole(formData.get("role"));
    const active = formData.get("active") === "true";
    const locationIds = parseLocationIds(formData);
    if (active && locationIds.length === 0) throw new InputError("Un usuario activo necesita al menos una ubicación.");

    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_update_user_access", {
      p_user_id: userId,
      p_role: role as Enums<"app_role">,
      p_active: active,
      p_location_ids: locationIds,
    });
    if (error) return fail(rpcMessage(error));

    revalidatePath("/panel", "layout");
    return ok(active ? "Acceso actualizado." : "Usuario desactivado: ya no puede entrar al panel.");
  });
}
