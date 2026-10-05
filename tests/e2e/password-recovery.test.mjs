/**
 * "Olvidé mi contraseña" de extremo a extremo contra el servidor Next en marcha
 * y Supabase de DESARROLLO.
 *
 * - Cuenta temporal `recuperacion.<tag>@mor-commerce.test` (se borra al final);
 *   las 4 cuentas fijas de prueba no se tocan.
 * - El enlace de recuperación se obtiene con la Admin API `generateLink`
 *   (token_hash de un solo uso, SIN enviar correo) y se abre contra nuestra
 *   ruta /panel/auth/recovery como lo haría el navegador.
 * - Las Server Actions se invocan como lo hace React.
 *
 * Requisitos: `npm run dev` + .env.local. Uso: npm run test:panel
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { loadDevEnv } from "../../scripts/dev/env.mjs";
import { createRealDataGuard } from "../helpers/real-data-guard.mjs";

const { url, publishableKey, secretKey } = loadDevEnv({ requireSecret: true });
const BASE = process.env.PANEL_BASE_URL ?? "http://localhost:3000";
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(url, secretKey, opts);

const tag = randomUUID().slice(0, 8).toLowerCase();
const email = `recuperacion.${tag}@mor-commerce.test`;
const oldPassword = `Ant-${randomUUID()}`;
const newPassword = `Nva-${randomUUID()}`;
let userId;
let actions = {};

/** Cookie jar mínimo a partir de Set-Cookie. */
function mergeCookies(jar, res) {
  for (const raw of res.headers.getSetCookie()) {
    const [pair, ...attrs] = raw.split(";");
    const idx = pair.indexOf("=");
    const name = pair.slice(0, idx).trim();
    const value = pair.slice(idx + 1).trim();
    const expired = attrs.some((a) => /max-age=0/i.test(a) || /expires=thu, 01 jan 1970/i.test(a));
    if (!value || expired) jar.delete(name);
    else jar.set(name, value);
  }
  return jar;
}
const cookieHeader = (jar) => [...jar].map(([n, v]) => `${n}=${v}`).join("; ");

async function findActionIds(names, path) {
  const html = await (await fetch(`${BASE}${path}`)).text();
  const srcs = [...html.matchAll(/src="(\/_next\/static\/[^"]+\.js)"/g)].map((m) => m[1]);
  const found = {};
  for (const src of srcs) {
    const js = await (await fetch(`${BASE}${src}`)).text();
    for (const name of names) {
      const m = js.match(new RegExp(`"([0-9a-f]{40,})":\\{"name":"${name}"\\}`));
      if (m) found[name] = m[1];
    }
  }
  return found;
}

async function callAction(id, cookie, fields, initialState) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(`_1_${k}`, v);
  fd.set("0", JSON.stringify([initialState, "$K1"]));
  const res = await fetch(`${BASE}/panel/forgot-password`, {
    method: "POST",
    headers: { ...(cookie ? { cookie } : {}), "Next-Action": id, Accept: "text/x-component" },
    body: fd,
    redirect: "manual",
  });
  const body = await res.text();
  // Resultado devuelto por la acción (última línea "1:{...}") o redirección.
  const line = body.split("\n").reverse().find((l) => /^1:\{/.test(l));
  return {
    status: res.status,
    redirect: res.headers.get("x-action-redirect"),
    result: line ? JSON.parse(line.slice(2)) : null,
    body,
  };
}

async function canSignIn(password) {
  const c = createClient(url, publishableKey, opts);
  const { error } = await c.auth.signInWithPassword({ email, password });
  return !error;
}

/** Sesión de recuperación real: enlace generado por Supabase abierto en nuestra ruta. */
async function openRecoveryLink() {
  const { data, error } = await service.auth.admin.generateLink({ type: "recovery", email });
  assert.equal(error, null, error?.message);
  const jar = new Map();
  const res = await fetch(
    `${BASE}/panel/auth/recovery?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=recovery`,
    { redirect: "manual" },
  );
  mergeCookies(jar, res);
  return { res, jar };
}

// Salvaguarda: lo que existía antes de la suite debe seguir existiendo después.
const guard = createRealDataGuard(loadDevEnv({ requireSecret: true }));
before(() => guard.snapshot());

before(async () => {
  const health = await fetch(`${BASE}/panel/login`).catch(() => null);
  assert.ok(health, `No hay servidor en ${BASE}. Ejecuta npm run dev.`);
  const { data, error } = await service.auth.admin.createUser({ email, password: oldPassword, email_confirm: true });
  assert.equal(error, null, error?.message);
  userId = data.user.id;
  actions = await findActionIds(["requestPasswordReset", "resetPassword"], "/panel/forgot-password");
  assert.ok(actions.requestPasswordReset && actions.resetPassword, "no se encontraron las acciones");
});

after(async () => {
  if (userId) await service.auth.admin.deleteUser(userId);
});

const initialRequest = { sent: false, error: null };
const initialReset = { error: null };

describe("Recuperación de contraseña", () => {
  test("login muestra «¿Olvidaste tu contraseña?» y la página de solicitud pide solo el correo", async () => {
    const login = await (await fetch(`${BASE}/panel/login`)).text();
    assert.ok(login.includes("¿Olvidaste tu contraseña?"));
    assert.ok(login.includes('href="/panel/forgot-password"'));
    const page = await (await fetch(`${BASE}/panel/forgot-password`)).text();
    assert.ok(page.includes('name="email"'));
    assert.ok(!page.includes('name="password"'));
  });

  test("1–2. correo existente e inexistente reciben exactamente la misma respuesta", async () => {
    const existing = await callAction(actions.requestPasswordReset, null, { email }, initialRequest);
    const missing = await callAction(
      actions.requestPasswordReset,
      null,
      { email: `no-existe.${tag}@mor-commerce.test` },
      initialRequest,
    );
    assert.deepEqual(existing.result, { sent: true, error: null });
    assert.deepEqual(missing.result, existing.result, "la respuesta no debe distinguir si la cuenta existe");
    for (const r of [existing, missing]) {
      // Solo el resultado de la acción: la carga RSC incluye el 404 estático ("Esta página no existe").
      assert.ok(!/no existe|no registrad|not found|no encontrad/i.test(JSON.stringify(r.result)), "no debe revelar existencia");
    }
    assert.equal(existing.status, missing.status);
    assert.equal(existing.body.length, missing.body.length, "las respuestas completas deben ser equivalentes");
  });

  test("correo con formato inválido se rechaza sin contactar a Supabase", async () => {
    const r = await callAction(actions.requestPasswordReset, null, { email: "no-es-correo" }, initialRequest);
    assert.deepEqual(r.result, { sent: false, error: "Escribe un correo válido." });
  });

  test("5. sin sesión de recuperación: no se puede definir contraseña", async () => {
    const r = await callAction(actions.resetPassword, null, { password: newPassword, confirm: newPassword }, initialReset);
    assert.match(r.result?.error ?? "", /no es válido o expiró/);
    const page = await (await fetch(`${BASE}/panel/reset-password`)).text();
    assert.ok(page.includes("Enlace no válido"));
  });

  test("5b. una sesión normal (login con contraseña) tampoco puede usar la recuperación", async () => {
    const jar = new Map();
    const sb = createServerClient(url, publishableKey, {
      cookies: {
        getAll: () => [...jar].map(([name, value]) => ({ name, value })),
        setAll: (l) => l.forEach(({ name, value }) => jar.set(name, value)),
      },
    });
    const { error } = await sb.auth.signInWithPassword({ email, password: oldPassword });
    assert.equal(error, null, error?.message);
    const r = await callAction(actions.resetPassword, cookieHeader(jar), { password: newPassword, confirm: newPassword }, initialReset);
    assert.match(r.result?.error ?? "", /no es válido o expiró/);
    assert.ok(await canSignIn(oldPassword), "la contraseña no debió cambiar");
  });

  test("enlace inválido → vuelve a solicitar con aviso", async () => {
    const res = await fetch(`${BASE}/panel/auth/recovery?token_hash=invalido&type=recovery`, { redirect: "manual" });
    assert.equal(res.status, 307);
    assert.match(res.headers.get("location") ?? "", /\/panel\/forgot-password\?estado=enlace-invalido/);
  });

  test("3–4, 6–8. enlace válido → validaciones → cambio → contraseña anterior deja de servir → nueva funciona", async () => {
    const { res, jar } = await openRecoveryLink();
    assert.equal(res.status, 307);
    const location = res.headers.get("location") ?? "";
    assert.match(location, /\/panel\/reset-password$/, "la URL final no debe llevar tokens");
    assert.ok(jar.size > 0, "debió crearse la sesión de recuperación");

    const page = await (await fetch(`${BASE}/panel/reset-password`, { headers: { cookie: cookieHeader(jar) } })).text();
    assert.ok(page.includes("Nueva contraseña") && page.includes('name="confirm"'));
    assert.ok(!/access_token|refresh_token/.test(page), "no exponer tokens en la página");

    // 3. menor de 10
    const short = await callAction(actions.resetPassword, cookieHeader(jar), { password: "corta", confirm: "corta" }, initialReset);
    assert.equal(short.result?.error, "La contraseña debe tener al menos 10 caracteres.");
    // 4. confirmación distinta
    const mismatch = await callAction(
      actions.resetPassword,
      cookieHeader(jar),
      { password: newPassword, confirm: `${newPassword}x` },
      initialReset,
    );
    assert.equal(mismatch.result?.error, "Las contraseñas no coinciden.");
    assert.ok(await canSignIn(oldPassword), "las validaciones no deben cambiar nada");

    // 6. cambio válido → redirige al acceso con confirmación
    const ok = await callAction(actions.resetPassword, cookieHeader(jar), { password: newPassword, confirm: newPassword }, initialReset);
    assert.match(ok.redirect ?? "", /\/panel\/login\?estado=contrasena-actualizada/);

    // 7. la anterior deja de funcionar · 8. la nueva permite entrar
    assert.equal(await canSignIn(oldPassword), false, "la contraseña anterior ya no debe funcionar");
    assert.equal(await canSignIn(newPassword), true, "la nueva contraseña debe permitir entrar");

    // La sesión de recuperación quedó cerrada: reutilizarla no permite otro cambio.
    const reuse = await callAction(
      actions.resetPassword,
      cookieHeader(jar),
      { password: `${newPassword}-2`, confirm: `${newPassword}-2` },
      initialReset,
    );
    assert.ok(!reuse.redirect, "una sesión de recuperación usada no debe permitir otro cambio");
    assert.equal(await canSignIn(newPassword), true);

    const login = await (await fetch(`${BASE}/panel/login?estado=contrasena-actualizada`)).text();
    assert.ok(login.includes("Tu contraseña se actualizó"));
  });

  test("las contraseñas no se guardan en tablas propias", async () => {
    const { data } = await service.from("profiles").select("*").eq("id", userId).maybeSingle();
    const serialized = JSON.stringify(data ?? {});
    assert.ok(!serialized.includes(newPassword) && !serialized.includes(oldPassword));
    assert.ok(!Object.keys(data ?? {}).some((k) => /pass/i.test(k)), "profiles no tiene columnas de contraseña");
  });
});

// Después de la limpieza propia de la suite (los hooks after corren en orden).
after(() => guard.verify());
