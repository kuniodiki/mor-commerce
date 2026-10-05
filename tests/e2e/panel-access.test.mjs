/**
 * Qué RECIBE realmente cada rol en el panel (HTML + carga RSC enviada al navegador).
 *
 * Inicia sesión con @supabase/ssr (mismas cookies que usa la app), pide las
 * páginas al servidor Next en marcha y revisa el contenido entregado. Lo que no
 * aparece aquí no llegó al navegador del usuario.
 *
 * Requisitos: `npm run dev` (o `next start`) con Supabase de desarrollo y
 * `npm run test:users`. Base URL: PANEL_BASE_URL (por defecto http://localhost:3000).
 * Uso: npm run test:panel
 */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { createServerClient } from "@supabase/ssr";
import { loadDevEnv } from "../../scripts/dev/env.mjs";
import { createRealDataGuard } from "../helpers/real-data-guard.mjs";

const { url, publishableKey } = loadDevEnv({ requireTestUsers: true });
const BASE = process.env.PANEL_BASE_URL ?? "http://localhost:3000";

async function cookieFor(key) {
  const jar = new Map();
  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const { error } = await supabase.auth.signInWithPassword({
    email: process.env[`MOR_TEST_${key}_EMAIL`],
    password: process.env[`MOR_TEST_${key}_PASSWORD`],
  });
  assert.equal(error, null, `login ${key}: ${error?.message}`);
  return [...jar].map(([n, v]) => `${n}=${v}`).join("; ");
}

async function page(path, cookie) {
  const res = await fetch(`${BASE}${path}`, { headers: cookie ? { cookie } : {}, redirect: "manual" });
  return { status: res.status, location: res.headers.get("location"), html: res.status === 200 ? await res.text() : "" };
}

/** Marcadores que solo deben llegar a un administrador. */
const ADMIN_ONLY = [
  "Matriz de permisos",
  "Autorizar devoluciones", // etiqueta de la matriz
  "Administrar usuarios", // etiqueta de la matriz
  "returns.authorize", // clave que solo existe en la matriz
  "users.manage",
  "costs.view",
  "sales.view_all",
];

let cookies;
// Salvaguarda: lo que existía antes de la suite debe seguir existiendo después.
const guard = createRealDataGuard(loadDevEnv({ requireSecret: true }));
before(() => guard.snapshot());

before(async () => {
  const health = await fetch(`${BASE}/panel/login`).catch(() => null);
  assert.ok(health, `No hay servidor en ${BASE}. Ejecuta npm run dev.`);
  cookies = {
    admin: await cookieFor("ADMIN"),
    operation: await cookieFor("OPERATION"),
    seller: await cookieFor("SELLER"),
    inactive: await cookieFor("INACTIVE"),
  };
});

describe("/panel/configuracion por rol", () => {
  test("admin: usuarios, ubicaciones, asignaciones y matriz", async () => {
    const { status, html } = await page("/panel/configuracion", cookies.admin);
    assert.equal(status, 200);
    for (const marker of ["Matriz de permisos", "Usuarios", "Ubicaciones", "Vendedor Puebla (test)", "Operación Poza Rica (test)", "Xalapa", "Mi cuenta"]) {
      assert.ok(html.includes(marker), `admin debía ver "${marker}"`);
    }
  });

  test("operation: solo su cuenta (Poza Rica)", async () => {
    const { status, html } = await page("/panel/configuracion", cookies.operation);
    assert.equal(status, 200);
    for (const marker of ["Mi cuenta", "Operación Poza Rica (test)", "Poza Rica", "Cerrar sesión"]) {
      assert.ok(html.includes(marker), `operation debía ver "${marker}"`);
    }
    for (const marker of [...ADMIN_ONLY, "Vendedor Puebla (test)", "Kunio (test)", "Usuario inactivo (test)", "Xalapa", "Puebla"]) {
      assert.ok(!html.includes(marker), `operation NO debía recibir "${marker}"`);
    }
  });

  test("seller Puebla: solo su cuenta (Puebla)", async () => {
    const { status, html } = await page("/panel/configuracion", cookies.seller);
    assert.equal(status, 200);
    for (const marker of ["Mi cuenta", "Vendedor Puebla (test)", "Puebla", "Cerrar sesión"]) {
      assert.ok(html.includes(marker), `seller debía ver "${marker}"`);
    }
    for (const marker of [...ADMIN_ONLY, "Operación Poza Rica (test)", "Kunio (test)", "Usuario inactivo (test)", "Xalapa", "Poza Rica"]) {
      assert.ok(!html.includes(marker), `seller NO debía recibir "${marker}"`);
    }
  });
});

describe("Resto del panel: seller/operation no reciben datos administrativos", () => {
  for (const role of ["operation", "seller"]) {
    for (const path of ["/panel", "/panel/productos"]) {
      test(`${role} ${path}`, async () => {
        const { status, html } = await page(path, cookies[role]);
        assert.equal(status, 200);
        for (const marker of [...ADMIN_ONLY, "Kunio (test)", "Usuario inactivo (test)", "Xalapa"]) {
          assert.ok(!html.includes(marker), `${role} NO debía recibir "${marker}" en ${path}`);
        }
      });
    }
  }

  test("seller no entra al editor de productos (requireAdmin en servidor)", async () => {
    const { status, location } = await page("/panel/productos/nuevo", cookies.seller);
    assert.equal(status, 307);
    assert.match(location ?? "", /\/panel\?acceso=denegado/);
  });
});

describe("Acceso", () => {
  test("sin sesión: /panel/configuracion redirige al acceso", async () => {
    const { status, location } = await page("/panel/configuracion");
    assert.equal(status, 307);
    assert.match(location ?? "", /\/panel\/login/);
  });

  test("usuario inactivo: no entra aunque tenga sesión Auth", async () => {
    const { status, location } = await page("/panel/configuracion", cookies.inactive);
    assert.equal(status, 307);
    assert.match(location ?? "", /\/panel\/login\?estado=inactiva/);
  });
});

// -----------------------------------------------------------------------------
// Gestión de usuarios: solo admin la recibe y solo admin puede ejecutarla
// -----------------------------------------------------------------------------

/** Busca el id público de una Server Action en el JavaScript de una página. */
async function findActionId(name, path = "/panel/configuracion", cookie = cookies.admin) {
  const html = (await page(path, cookie)).html;
  // Acciones pasadas como prop desde un Server Component: su id viaja en la carga RSC del HTML.
  const inHtml = html.match(new RegExp(`\\\\"id\\\\":\\\\"([0-9a-f]{40,})\\\\",\\\\"bound\\\\":null,\\\\"name\\\\":\\\\"${name}\\\\"`));
  if (inHtml) return inHtml[1];
  const srcs = [...html.matchAll(/src="(\/_next\/static\/[^"]+\.js)"/g)].map((m) => m[1]);
  for (const src of srcs) {
    const js = await (await fetch(`${BASE}${src}`)).text();
    const m = js.match(new RegExp(`"([0-9a-f]{40,})":\{"name":"${name}"\}`));
    if (m) return m[1];
  }
  return null;
}

/** Invoca una Server Action (prevState, formData) como lo hace React. */
async function callAction(id, cookie, fields) {
  const fd = new FormData();
  // Formato de React (encodeReply): campos del FormData referenciado "$K1" con prefijo "_1_".
  for (const [k, v] of Object.entries(fields)) for (const item of [].concat(v)) fd.append(`_1_${k}`, item);
  fd.set("0", JSON.stringify([{ ok: false, message: null }, "$K1"]));
  const res = await fetch(`${BASE}/panel/configuracion`, {
    method: "POST",
    headers: { cookie, "Next-Action": id, Accept: "text/x-component" },
    body: fd,
  });
  return { status: res.status, redirect: res.headers.get("x-action-redirect"), body: await res.text() };
}

describe("Gestión de usuarios en /panel/configuracion", () => {
  test("admin recibe la gestión: invitar, correos y gestionar acceso", async () => {
    const { html } = await page("/panel/configuracion", cookies.admin);
    for (const marker of ["Invitar usuario", "Gestionar acceso", "vendedor.pue@mor-commerce.test", "operacion.pzr@mor-commerce.test"]) {
      assert.ok(html.includes(marker), `admin debía ver "${marker}"`);
    }
  });

  for (const role of ["operation", "seller"]) {
    test(`${role} no recibe gestión de usuarios ni correos ajenos`, async () => {
      const { html } = await page("/panel/configuracion", cookies[role]);
      for (const marker of ["Invitar usuario", "Gestionar acceso", "admin@mor-commerce.test", "inactivo@mor-commerce.test"]) {
        assert.ok(!html.includes(marker), `${role} NO debía recibir "${marker}"`);
      }
    });
  }
});

describe("Server Actions de usuarios llamadas directamente (sin UI)", () => {
  let inviteId, accessId;
  before(async () => {
    inviteId = await findActionId("inviteUser");
    accessId = await findActionId("updateUserAccess");
    assert.ok(inviteId && accessId, "no se encontraron los ids de las acciones");
  });

  test("control: como admin la acción llega a la validación", async () => {
    const r = await callAction(inviteId, cookies.admin, {
      name: "Control",
      email: "control.validacion@mor-commerce.test",
      role: "seller",
      location_ids: "00000000-0000-0000-0000-000000000000",
    });
    assert.equal(r.status, 200);
    assert.ok(r.body.includes("Alguna ubicación no existe"), "admin debía llegar a la validación de ubicaciones");
  });

  for (const role of ["operation", "seller", "inactive"]) {
    test(`${role}: inviteUser directo → rechazado`, async () => {
      const r = await callAction(inviteId, cookies[role], {
        name: "Ataque",
        email: `ataque.directo.${role}@mor-commerce.test`,
        role: "seller",
        location_ids: "00000000-0000-0000-0000-000000000000",
      });
      assert.ok(r.body.includes("No tienes permiso"), `${role} debía ser rechazado`);
    });

    test(`${role}: updateUserAccess directo → rechazado`, async () => {
      const r = await callAction(accessId, cookies[role], {
        user_id: "00000000-0000-0000-0000-000000000000",
        role: "operation",
        active: "true",
        location_ids: "00000000-0000-0000-0000-000000000000",
      });
      assert.ok(r.body.includes("No tienes permiso"), `${role} debía ser rechazado`);
    });
  }

  test("ni el admin puede invitar con rol 'admin' por la acción normal", async () => {
    const r = await callAction(inviteId, cookies.admin, {
      name: "Intento",
      email: "intento.admin@mor-commerce.test",
      role: "admin",
      location_ids: "00000000-0000-0000-0000-000000000000",
    });
    assert.ok(r.body.includes("Rol inválido"), "el rol admin no se acepta en la invitación");
  });
});

// -----------------------------------------------------------------------------
// Catálogo: operation gestiona productos; seller no. Llamadas directas a las
// Server Actions (no solo la interfaz).
// -----------------------------------------------------------------------------
describe("Catálogo por rol en el panel", () => {
  let createId, deleteDraftId, categoryId, createdId;

  before(async () => {
    const nuevo = await page("/panel/productos/nuevo", cookies.operation);
    assert.equal(nuevo.status, 200, "operation debía entrar a Nuevo producto");
    // La categoría del formulario (el primer <option> con uuid de la página es el selector de ubicación).
    categoryId = nuevo.html.match(/name="category_id"[^>]*>[\s\S]*?<option value="([0-9a-f-]{36})"/)?.[1];
    createId = await findActionId("createProduct", "/panel/productos/nuevo", cookies.operation);
    assert.ok(categoryId && createId, "faltan datos para la prueba");
  });

  test("operation ve «Nuevo producto» y no ve costos", async () => {
    const { status, html } = await page("/panel/productos", cookies.operation);
    assert.equal(status, 200);
    assert.ok(html.includes('href="/panel/productos/nuevo"'), "debía ver Nuevo producto");
    assert.ok(!html.includes("Costo demo") && !html.includes("costs.view"));
  });

  test("operation crea producto mediante la Server Action", async () => {
    const r = await callAction(createId, cookies.operation, {
      name: `Producto operación e2e ${Date.now()}`,
      category_id: categoryId,
      unit: "piece",
    });
    const redirect = (r.redirect ?? "").match(/\/panel\/productos\/([0-9a-f-]{36})/)?.[1];
    assert.ok(redirect, `debía redirigir al editor: ${r.body.slice(-200)}`);
    createdId = redirect;
  });

  test("operation abre el editor: variantes, fotos y publicación; sin borrar", async () => {
    const { status, html } = await page(`/panel/productos/${createdId}`, cookies.operation);
    assert.equal(status, 200);
    for (const marker of ["Nueva variante", "Subir fotografía", "Publicación en la web", "Activar"]) {
      assert.ok(html.includes(marker), `operation debía ver "${marker}"`);
    }
    assert.ok(!html.includes("Eliminar borrador"), "borrar es solo de admin");
  });

  test("operation NO puede borrar el borrador (acción directa con el id que ve el admin)", async () => {
    deleteDraftId = await findActionId("deleteDraftProduct", `/panel/productos/${createdId}`, cookies.admin);
    assert.ok(deleteDraftId, "no se encontró deleteDraftProduct");
    const r = await callAction(deleteDraftId, cookies.operation, { product_id: createdId });
    assert.ok(r.body.includes("No tienes permiso"), "borrar debía rechazarse para operation");
  });

  test("seller NO crea productos (acción directa) ni entra al editor", async () => {
    const r = await callAction(createId, cookies.seller, { name: "Ataque seller", category_id: categoryId, unit: "piece" });
    assert.ok(r.body.includes("No tienes permiso"));
    const editor = await page(`/panel/productos/${createdId}`, cookies.seller);
    assert.equal(editor.status, 307);
  });

  test("admin conserva el borrado (limpieza)", async () => {
    const html = (await page(`/panel/productos/${createdId}`, cookies.admin)).html;
    assert.ok(html.includes("Eliminar borrador"));
    const r = await callAction(deleteDraftId, cookies.admin, { product_id: createdId });
    assert.ok(!r.body.includes("No tienes permiso"));
    const after = await page(`/panel/productos/${createdId}`, cookies.admin);
    assert.equal(after.status, 404, "el borrador debía quedar eliminado");
  });
});

// Después de la limpieza propia de la suite (los hooks after corren en orden).
after(() => guard.verify());
