/**
 * Crea/actualiza los USUARIOS DE PRUEBA de desarrollo (no personas reales):
 *
 *   admin       Kunio (test)                 → todas las ubicaciones
 *   operation   Operación Poza Rica (test)   → PZR
 *   seller      Vendedor Puebla (test)       → PUE
 *   seller      Usuario inactivo (test)      → PUE, perfil INACTIVO
 *
 * - Usa la clave secreta (server-only) SOLO en este proceso local.
 * - Genera contraseñas aleatorias y las guarda en .env.test.local (ignorado por git).
 * - No imprime contraseñas ni claves.
 * - Exige MOR_SUPABASE_ENV=development.
 *
 * Uso: npm run test:users
 */
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { fail, loadDevEnv } from "./env.mjs";

const { url, secretKey } = loadDevEnv({ requireSecret: true });
const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

const DOMAIN = "mor-commerce.test"; // TLD reservado para pruebas: no recibe correo real.

const users = [
  { key: "ADMIN", email: `admin@${DOMAIN}`, name: "Kunio (test)", role: "admin", active: true, locations: ["PZR", "PUE", "XAL"] },
  { key: "OPERATION", email: `operacion.pzr@${DOMAIN}`, name: "Operación Poza Rica (test)", role: "operation", active: true, locations: ["PZR"] },
  { key: "SELLER", email: `vendedor.pue@${DOMAIN}`, name: "Vendedor Puebla (test)", role: "seller", active: true, locations: ["PUE"] },
  { key: "INACTIVE", email: `inactivo@${DOMAIN}`, name: "Usuario inactivo (test)", role: "seller", active: false, locations: ["PUE"] },
];

const password = () => `${randomBytes(18).toString("base64url")}Aa1!`;

async function findUserByEmail(email) {
  for (let page = 1; page < 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) fail(`listUsers: ${error.message}`);
    const found = data.users.find((u) => u.email === email);
    if (found) return found;
    if (data.users.length < 200) return null;
  }
  return null;
}

const { data: locations, error: locError } = await admin.from("locations").select("id, code");
if (locError) fail(`No se pudieron leer ubicaciones (¿migraciones aplicadas?): ${locError.message}`);
const locationId = Object.fromEntries(locations.map((l) => [l.code, l.id]));

const envLines = [
  "# Usuarios de PRUEBA de desarrollo (generado por scripts/dev/setup-test-users.mjs).",
  "# Archivo local, ignorado por git. No contiene datos de personas reales.",
];

for (const u of users) {
  const pass = password();
  let user = await findUserByEmail(u.email);

  if (user) {
    const { error } = await admin.auth.admin.updateUserById(user.id, { password: pass, email_confirm: true });
    if (error) fail(`updateUser ${u.email}: ${error.message}`);
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email: u.email,
      password: pass,
      email_confirm: true,
      user_metadata: { display_name: u.name },
    });
    if (error) fail(`createUser ${u.email}: ${error.message}`);
    user = data.user;
  }

  // El trigger crea el perfil como seller inactivo; aquí se fija el estado de prueba.
  const { error: profileError } = await admin
    .from("profiles")
    .update({ display_name: u.name, role: u.role, active: u.active })
    .eq("id", user.id);
  if (profileError) fail(`perfil ${u.email}: ${profileError.message}`);

  await admin.from("user_locations").delete().eq("user_id", user.id);
  const rows = u.locations.map((code) => ({ user_id: user.id, location_id: locationId[code] }));
  const { error: ulError } = await admin.from("user_locations").insert(rows);
  if (ulError) fail(`ubicaciones ${u.email}: ${ulError.message}`);

  envLines.push(`MOR_TEST_${u.key}_EMAIL=${u.email}`, `MOR_TEST_${u.key}_PASSWORD=${pass}`);
  console.log(`✔ ${u.name} · ${u.role}${u.active ? "" : " (inactivo)"} · ${u.locations.join(", ")}`);
}

writeFileSync(".env.test.local", `${envLines.join("\n")}\n`, { encoding: "utf8" });
console.log("✔ Credenciales de prueba guardadas en .env.test.local (no se muestran).");
