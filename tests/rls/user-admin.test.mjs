/**
 * Gestión de usuarios e invitaciones contra Supabase de DESARROLLO.
 *
 * - Cuentas invitadas creadas con la Admin API `generateLink({ type: "invite" })`:
 *   mismo efecto en Auth que `inviteUserByEmail` (usuario invitado + trigger de
 *   perfil) pero SIN enviar correo (no consume el límite de envíos ni escribe a
 *   direcciones .test). El envío real se prueba aparte (docs/SECURITY.md).
 * - Todo lo demás se ejecuta como cada rol con la publishable key + su sesión.
 * - La clave secreta se usa solo aquí (proceso local) para crear/limpiar cuentas.
 *
 * Uso: npm run test:rls
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { loadDevEnv } from "../../scripts/dev/env.mjs";
import { createRealDataGuard } from "../helpers/real-data-guard.mjs";

const { url, publishableKey, secretKey } = loadDevEnv({ requireSecret: true, requireTestUsers: true });
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(url, secretKey, opts);
const tag = randomUUID().slice(0, 8).toLowerCase();
const created = [];

async function signedIn(key) {
  const client = createClient(url, publishableKey, opts);
  const { data, error } = await client.auth.signInWithPassword({
    email: process.env[`MOR_TEST_${key}_EMAIL`],
    password: process.env[`MOR_TEST_${key}_PASSWORD`],
  });
  assert.equal(error, null, error?.message);
  return { client, userId: data.user.id };
}

/** Crea una cuenta invitada (sin correo) como lo haría inviteUserByEmail. */
async function invitedAccount(label, name) {
  const email = `invitado.${label}.${tag}@mor-commerce.test`;
  const { data, error } = await service.auth.admin.generateLink({ type: "invite", email, options: { data: { display_name: name } } });
  assert.equal(error, null, error?.message);
  created.push(data.user.id);
  return { id: data.user.id, email };
}

let A, OP, SE, IN, loc;

// Salvaguarda: lo que existía antes de la suite debe seguir existiendo después.
const guard = createRealDataGuard(loadDevEnv({ requireSecret: true }));
before(() => guard.snapshot());

before(async () => {
  [A, OP, SE, IN] = await Promise.all(["ADMIN", "OPERATION", "SELLER", "INACTIVE"].map(signedIn));
  const { data } = await A.client.from("locations").select("id, code");
  loc = Object.fromEntries(data.map((l) => [l.code, l.id]));
});

after(async () => {
  for (const id of created) await service.auth.admin.deleteUser(id);
});

describe("Admin: directorio e invitaciones", () => {
  test("lista usuarios con correo, rol, estado y ubicaciones", async () => {
    const { data, error } = await A.client.rpc("admin_list_users");
    assert.equal(error, null, error?.message);
    const seller = data.find((u) => u.id === SE.userId);
    assert.ok(seller.email.endsWith("@mor-commerce.test"));
    assert.equal(seller.role, "seller");
    assert.equal(seller.active, true);
    assert.deepEqual(seller.location_ids, [loc.PUE]);
  });

  test("una cuenta recién invitada nace sin acceso (seller inactivo, sin ubicaciones)", async () => {
    const acct = await invitedAccount("pendiente", "Invitado pendiente (test)");
    const { data } = await A.client.rpc("admin_list_users");
    const u = data.find((x) => x.id === acct.id);
    assert.equal(u.active, false);
    assert.equal(u.role, "seller");
    assert.deepEqual(u.location_ids, []);
    assert.ok(u.invited_at, "debe figurar como invitado");
    assert.equal(u.email_confirmed_at, null, "invitación pendiente");
  });

  test("invita seller y asigna Puebla en una transacción", async () => {
    const acct = await invitedAccount("seller", "Invitado vendedor (test)");
    const { error } = await A.client.rpc("admin_provision_invited_user", {
      p_user_id: acct.id,
      p_display_name: "Invitado vendedor (test)",
      p_role: "seller",
      p_location_ids: [loc.PUE],
    });
    assert.equal(error, null, error?.message);
    const { data } = await A.client.rpc("admin_list_users");
    const u = data.find((x) => x.id === acct.id);
    assert.equal(u.role, "seller");
    assert.equal(u.active, true);
    assert.deepEqual(u.location_ids, [loc.PUE]);
  });

  test("invita operation con varias ubicaciones", async () => {
    const acct = await invitedAccount("operation", "Invitado operación (test)");
    const { error } = await A.client.rpc("admin_provision_invited_user", {
      p_user_id: acct.id,
      p_display_name: "Invitado operación (test)",
      p_role: "operation",
      p_location_ids: [loc.PZR, loc.XAL],
    });
    assert.equal(error, null, error?.message);
    const { data } = await A.client.rpc("admin_list_users");
    const u = data.find((x) => x.id === acct.id);
    assert.equal(u.role, "operation");
    assert.deepEqual([...u.location_ids].sort(), [loc.PZR, loc.XAL].sort());
  });

  test("no puede invitar como admin (operación protegida)", async () => {
    const acct = await invitedAccount("admin", "Intento admin (test)");
    const { error } = await A.client.rpc("admin_provision_invited_user", {
      p_user_id: acct.id,
      p_display_name: "Intento admin (test)",
      p_role: "admin",
      p_location_ids: [loc.PZR],
    });
    assert.equal(error?.code, "42501");
  });
});

describe("Admin: gestionar acceso de usuarios existentes", () => {
  let target;
  before(async () => {
    target = await invitedAccount("gestion", "Usuario gestionado (test)");
    // Contraseña solo para poder iniciar sesión como este usuario en la prueba.
    const password = `${randomUUID()}Aa1!`;
    await service.auth.admin.updateUserById(target.id, { password, email_confirm: true });
    target.password = password;
    const { error } = await A.client.rpc("admin_provision_invited_user", {
      p_user_id: target.id,
      p_display_name: "Usuario gestionado (test)",
      p_role: "seller",
      p_location_ids: [loc.PUE],
    });
    assert.equal(error, null, error?.message);
  });

  test("cambia rol y asignaciones (rol + estado + ubicaciones en una transacción)", async () => {
    const { error } = await A.client.rpc("admin_update_user_access", {
      p_user_id: target.id,
      p_role: "operation",
      p_active: true,
      p_location_ids: [loc.PZR, loc.PUE],
    });
    assert.equal(error, null, error?.message);
    const { data } = await A.client.rpc("admin_list_users");
    const u = data.find((x) => x.id === target.id);
    assert.equal(u.role, "operation");
    assert.deepEqual([...u.location_ids].sort(), [loc.PZR, loc.PUE].sort());
  });

  test("quita una ubicación", async () => {
    const { error } = await A.client.rpc("admin_update_user_access", {
      p_user_id: target.id,
      p_role: "operation",
      p_active: true,
      p_location_ids: [loc.PZR],
    });
    assert.equal(error, null, error?.message);
  });

  test("desactivar impide operar aunque la cuenta Auth siga existiendo", async () => {
    const client = createClient(url, publishableKey, opts);
    const login = await client.auth.signInWithPassword({ email: target.email, password: target.password });
    assert.equal(login.error, null, login.error?.message);
    const before = await client.from("locations").select("code");
    assert.deepEqual(before.data.map((r) => r.code), ["PZR"]);

    const { error } = await A.client.rpc("admin_update_user_access", {
      p_user_id: target.id,
      p_role: "operation",
      p_active: false,
      p_location_ids: [loc.PZR],
    });
    assert.equal(error, null, error?.message);

    // Misma sesión, ya sin acceso: RLS deja de devolver datos internos.
    const afterRes = await client.from("locations").select("code");
    assert.equal(afterRes.data.length, 0);
    const { data: authUser } = await service.auth.admin.getUserById(target.id);
    assert.ok(authUser.user, "la cuenta Auth no se borra");
  });

  test("reactiva", async () => {
    const { error } = await A.client.rpc("admin_update_user_access", {
      p_user_id: target.id,
      p_role: "seller",
      p_active: true,
      p_location_ids: [loc.PUE],
    });
    assert.equal(error, null, error?.message);
  });

  test("activo exige al menos una ubicación", async () => {
    const { error } = await A.client.rpc("admin_update_user_access", {
      p_user_id: target.id,
      p_role: "seller",
      p_active: true,
      p_location_ids: [],
    });
    assert.equal(error?.code, "22023");
  });

  test("ubicación inexistente → rechazada", async () => {
    const { error } = await A.client.rpc("admin_update_user_access", {
      p_user_id: target.id,
      p_role: "seller",
      p_active: true,
      p_location_ids: [randomUUID()],
    });
    assert.equal(error?.code, "22023");
  });

  test("no promueve a admin desde el panel", async () => {
    const { error } = await A.client.rpc("admin_update_user_access", {
      p_user_id: target.id,
      p_role: "admin",
      p_active: true,
      p_location_ids: [loc.PUE],
    });
    assert.equal(error?.code, "42501");
    const { error: legacy } = await A.client.rpc("admin_update_profile", {
      p_user_id: target.id,
      p_display_name: "x",
      p_role: "admin",
      p_active: true,
    });
    assert.equal(legacy?.code, "42501", "la RPC anterior también quedó protegida");
  });

  test("no modifica administradores ni a sí mismo", async () => {
    const { error } = await A.client.rpc("admin_update_user_access", {
      p_user_id: A.userId,
      p_role: "seller",
      p_active: false,
      p_location_ids: [loc.PUE],
    });
    assert.equal(error?.code, "42501");
  });
});

describe("Operation, seller e inactivo: sin gestión de usuarios", () => {
  for (const [label, who] of [["operation", () => OP], ["seller", () => SE], ["inactivo", () => IN]]) {
    test(`${label}: no lista, no invita, no cambia roles, asignaciones ni estado`, async () => {
      const u = who();
      assert.equal((await u.client.rpc("admin_list_users")).error?.code, "42501", "listar");
      const args = { p_user_id: SE.userId, p_role: "operation", p_active: true, p_location_ids: [loc.XAL] };
      assert.equal((await u.client.rpc("admin_update_user_access", args)).error?.code, "42501", "acceso");
      assert.equal(
        (
          await u.client.rpc("admin_provision_invited_user", {
            p_user_id: SE.userId,
            p_display_name: "x",
            p_role: "operation",
            p_location_ids: [loc.XAL],
          })
        ).error?.code,
        "42501",
        "provisionar",
      );
      assert.equal((await u.client.rpc("admin_set_user_locations", { p_user_id: u.userId, p_location_ids: [loc.XAL] })).error?.code, "42501");
      // La Admin API de Auth no acepta su sesión ni la publishable key.
      const invite = await u.client.auth.admin.inviteUserByEmail(`ataque.${label}.${tag}@mor-commerce.test`);
      assert.ok(invite.error, "inviteUserByEmail debe rechazarse sin clave secreta");
    });
  }

  test("anon tampoco puede usar la Admin API", async () => {
    const anon = createClient(url, publishableKey, opts);
    const invite = await anon.auth.admin.inviteUserByEmail(`ataque.anon.${tag}@mor-commerce.test`);
    assert.ok(invite.error);
    assert.ok((await anon.rpc("admin_list_users")).error, "anon no ejecuta admin_list_users");
  });

  test("ningún ataque creó cuentas", async () => {
    const { data } = await service.auth.admin.listUsers({ perPage: 200 });
    assert.equal(data.users.filter((u) => u.email?.startsWith("ataque.")).length, 0);
  });
});

// Después de la limpieza propia de la suite (los hooks after corren en orden).
after(() => guard.verify());
