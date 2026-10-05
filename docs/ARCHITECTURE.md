# MÓR Commerce — Arquitectura

## Estado de partida (Fase 0, 2026-10-02)

La carpeta `MORJOYERIA` contenía únicamente `MOR-Plan-Claude-Code.md` (movido a `docs/MOR-PLAN.md`).
No había repositorio git, código de la web actual, logo, fotografías ni exportaciones de Canva.
**No se ha auditado ni modificado el sitio publicado en morjoyeria.com**: su stack, hosting y
contenido siguen sin conocerse; la migración/sustitución queda pendiente (ver TASKS).

## Stack

| Pieza | Versión | Motivo |
|---|---|---|
| Next.js (App Router) | 16.3.8 | Web + panel en una app; SSG para la tienda |
| React | 19.2.8 | Requerido por Next 16 |
| TypeScript | 5.x (strict) | Contratos de dominio tipados |
| Tailwind CSS | 4.x | Tokens vía `@theme` en CSS |
| lucide-react | 1.x | Íconos del panel |
| @supabase/supabase-js | 2.117 | Cliente de Supabase |
| @supabase/ssr | 0.12 | Sesión por cookies en App Router |
| supabase (CLI, dev) | 2.119 | Migraciones, base local, tipos |
| Node | ≥ 20.9 (probado con 20.19.4) | Requisito de Next 16 |

Supabase PostgreSQL, Auth y Storage: integrados en código (Fase 2). Conexión a un proyecto de desarrollo pendiente.

> Next 16 trae cambios respecto a versiones anteriores (`params` es `Promise`, helpers
> globales `PageProps`/`LayoutProps`, `middleware` → `proxy`). Ver `AGENTS.md`: consultar
> `node_modules/next/dist/docs/` antes de usar APIs nuevas.

## Estructura

```
docs/                       Plan maestro y documentación viva
public/brand/logos/         Logos oficiales (únicos activos de marca públicos)
references/brand/           Referencias internas: PDFs, tokens JSON, README, monogramas (propuesta). No públicas
src/
  app/
    layout.tsx              Raíz: fuentes, metadata, lang es-MX
    globals.css             TOKENS de diseño (@theme)
    robots.ts               noindex total en demo; /panel siempre excluido
    not-found.tsx
    (store)/                Web pública (grupo de rutas, comparte header/footer)
      page.tsx              Home
      colecciones/ categoria/[slug]/ producto/[slug]/
      cuidados/ envios/ cambios/ contacto/
    panel/                  Panel privado (noindex)
      layout.tsx            Provider demo + shell; sin demo → aviso "Fase 2"
      page.tsx              Inicio
      nueva-venta/ ventas/ productos/ inventario/ compras/ transferencias/ configuracion/
  components/
    ui/                     Primitivas de marca: Button, Badge, Logo, ProductImage, pending
    store/                  Header, footer, tarjetas, grid, InfoPage, VariantPicker, WhatsApp
    panel/                  Shell, contexto demo, ui compacta, scope por rol
      views/                Una vista por pantalla
      pos/                  POS: carrito (reducer), hoja de variante, diálogo demo
  config/                   site (contacto, navegación), brand (activos de marca), demo (flag), panel-nav
  data/
    categories.ts           Categorías reales
    locations.ts            Ubicaciones previstas (Poza Rica, Puebla, Xalapa)
    demo/                   DATOS DE PRUEBA (ficticios)
  lib/
    data/catalog.ts         Acceso al catálogo público (proyección)
    data/operations.ts      Acceso a datos del panel
    permissions.ts          Matriz de permisos (solo UI en Fase 1)
    format.ts               Dinero (centavos MXN), fechas (America/Mexico_City), SKU
  types/domain.ts           Modelo de dominio completo (ver DATA-MODEL.md)
```

## Decisiones

1. **Proyecto nuevo y paralelo.** No hay código de la web actual; se construye en paralelo
   como indica el plan §3. Las redirecciones desde rutas antiguas se definirán cuando se inspeccione el sitio actual.
2. **Una sola app** para web y panel (`/panel`), compartiendo tipos y catálogo.
3. **Capa de acceso a datos** (`src/lib/data/*`) como única puerta: hoy devuelve datos demo;
   en Fase 2 consultará Supabase sin cambiar los componentes.
4. **Proyección pública.** La tienda recibe `PublicProduct` (sin costos, sin stock por ubicación,
   sin vendedores). Los precios demo **no** se exponen en la web: se muestra “Precio por confirmar”.
5. **Origen de datos explícito** (`src/config/demo.ts`, `NEXT_PUBLIC_DATA_SOURCE`): `demo`, `supabase` o `none`;
   nunca mezclados. En demo: franja “Datos de prueba” y `robots: disallow /`. Detalle en “Integración Supabase”.
6. **Sin persistencia falsa.** El carrito del POS vive en memoria (`useReducer`). No se usa
   localStorage para inventario, ventas ni permisos. Confirmar venta muestra “no se registró”.
7. **Vista de rol (demo).** El selector del panel cambia rol/ubicación en memoria para revisar
   la UI por permisos. **No es autorización.** Los datos demo (incluidos costos ficticios) llegan
   al navegador; en Fase 2 los costos nunca saldrán del servidor para roles sin permiso.
8. **Dinero en centavos enteros**, fechas ISO UTC, presentación en `America/Mexico_City`.
9. **SEO**: tienda estática (SSG). Productos demo con `noindex`. Panel con `noindex` y excluido en robots.

## Rutas

| Ruta | Tipo | Estado |
|---|---|---|
| `/` | Estática | Home completa |
| `/colecciones` | Estática | Colecciones o estado vacío |
| `/categoria/[slug]` | SSG (4 categorías) | Grid + navegación entre categorías |
| `/producto/[slug]` | SSG (demo) / 404 | Galería 4:5, variantes, datos pendientes |
| `/cuidados`, `/envios`, `/cambios` | Estáticas | Estructura editable con “Contenido pendiente” |
| `/contacto` | Estática | Datos “Por confirmar”, WhatsApp configurable |
| `/panel/login` | Dinámica | Acceso con correo y contraseña (sin registro) |
| `/panel/auth/confirm` | Route Handler | Verifica enlaces (token_hash / PKCE) |
| `/panel/auth/callback` | Cliente | Acepta invitaciones con la plantilla estándar (sesión en `#`) |
| `/panel/forgot-password` | Dinámica | Pedir enlace de recuperación (respuesta neutra) |
| `/panel/auth/recovery` | Route Handler | Canjea el enlace de recuperación (PKCE `code` / `token_hash`) |
| `/panel/reset-password` | Dinámica | Nueva contraseña; exige sesión de recuperación reciente (`amr`) |
| `/panel/cuenta/contrasena` | Dinámica | Definir contraseña (requiere sesión) |
| `/panel/*` (grupo `(app)`) | Dinámicas en modo supabase | Requieren sesión + perfil activo; demo sin login |

## Integración Supabase (Fase 2)

Patrón oficial vigente de `@supabase/ssr` para Next.js 16 (App Router + `proxy.ts`). Ver `docs/SECURITY.md`.

| Pieza | Archivo | Notas |
|---|---|---|
| Variables públicas | `src/lib/supabase/env.ts` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
| Cliente navegador | `src/lib/supabase/client.ts` | `createBrowserClient`; sesión en cookies |
| Cliente servidor | `src/lib/supabase/server.ts` | `createServerClient` con `cookies()`; uno por request |
| Cliente público | `createPublicClient()` en `server.ts` | Sin cookies → siempre `anon`; para la tienda |
| Cliente admin | `src/lib/supabase/admin.ts` | `SUPABASE_SECRET_KEY`, `server-only`; solo tras `assertAdmin()` |
| Proxy | `src/proxy.ts` + `src/lib/supabase/proxy.ts` | Solo `/panel/*`: refresca sesión (`getClaims`) y redirige sin sesión |
| Sesión | `src/lib/auth/session.ts` | `requireStaff`, `requireAdmin`, `assertAdmin`, `guardPanelPage` |
| Acciones | `src/lib/auth/actions.ts` | `signIn`, `signOut`, `updatePassword`, `requestPasswordReset`, `resetPassword` (Server Actions) |
| Recuperación | `src/lib/auth/recovery.ts` | Sesión de recuperación (`amr`), URL base del sitio |
| Rutas de acceso | `/panel/login`, `/panel/auth/confirm`, `/panel/cuenta/contrasena` | Sin registro público |
| Datos públicos | `src/lib/data/catalog.ts` | demo / supabase (`anon`) / none |
| Datos del panel | `src/lib/data/operations.ts` (demo) y `operations-live.ts` (Supabase, RLS) | Nunca carga costos |
| Editor de catálogo | `src/lib/data/catalog-admin.ts`, `src/lib/catalog/admin-actions.ts`, `src/lib/catalog/parse.ts` | Server Actions con `assertCatalogManager()` (borrados: `assertAdmin()`); escritura con la sesión del usuario (RLS) |
| UI del editor | `src/components/panel/catalog/*`, rutas `/panel/productos/nuevo` y `/panel/productos/[id]` | `requireCatalogManager()` (admin u operation) en servidor |
| Usuarios (admin) | `src/lib/users/admin-users.ts` (directorio vía RPC), `src/lib/users/admin-actions.ts` (invitar, gestionar acceso), `src/components/panel/settings/*` | Admin API solo en `inviteUser` (servidor) |
| Aceptar invitación | `/panel/auth/callback` (cliente, plantilla estándar) y `/panel/auth/confirm` (servidor, token_hash/PKCE) | |
| Permisos de UI | `src/lib/roles.ts` (cliente) y `src/lib/permissions.ts` (server-only, matriz) | El cliente solo recibe los permisos de su rol |
| Esquema | `supabase/migrations/*.sql` | Reconstruible desde el repo |
| Config local | `supabase/config.toml` | `enable_signup = false`, contraseña mínima 10 |

### Origen de datos (`src/config/demo.ts`)

`NEXT_PUBLIC_DATA_SOURCE = demo | supabase | none`. Sin definir: `supabase` si hay URL + publishable key;
si no, `demo` en desarrollo y `none` en producción. **Nunca se mezclan fuentes**: en modo `supabase` no aparece
ningún dato demo, y en modo `demo` no se consulta Supabase.

| | demo | supabase | none |
|---|---|---|---|
| Web pública | productos “Datos de prueba” | productos publicados reales | estados vacíos |
| `/panel` | demo sin login, vista de rol | login real, perfil activo, RLS | aviso “sin fuente de datos” |
| Inventario | demo | real (Fase 3A): conteo inicial, existencias, ajustes admin, historial, conciliación | — |
| Proveedores, compras, recepciones | demo (aviso) | real (Fase 3B): proveedores, órdenes, recepción parcial/dañada, corrección, historial | — |
| POS, ventas, transferencias | demo | “Disponible en una siguiente fase” | — |

### Estructura del panel

```
src/app/panel/
  layout.tsx              metadata + noindex (sin control de acceso)
  login/                  acceso (público)
  auth/confirm/route.ts   enlaces de invitación / recuperación
  cuenta/contrasena/      definir contraseña (requiere sesión)
  (app)/                  ÁREA PROTEGIDA: layout con requireStaff + guardPanelPage en cada página
```

### Compras (Fase 3B)

| Pieza | Ubicación | Notas |
|---|---|---|
| Lecturas | `src/lib/data/purchasing.ts` | Admin: tablas por RLS + RPC `admin_*` (únicas con costos). Recepción: solo RPC sanitizadas |
| Server Actions | `src/lib/purchasing/actions.ts` | `assertAdmin()` (proveedores, órdenes, correcciones) / `assertReceiver()` (recepción) |
| Etiquetas y formato | `src/lib/purchasing/labels.ts` | Monedas MXN/USD, importes en unidades menores con su moneda original |
| Pantallas | `/panel/proveedores`, `/panel/compras`, `/panel/compras/nueva`, `/panel/compras/[id]`, `/panel/recepciones`, `/panel/recepciones/[id]`, `/panel/recepciones/historial` | Recepciones optimizadas para celular |

Proveedor = tienda concreta; el marketplace es el origen (`kind`). Una ubicación destino por orden (hoy la
operación real es solo Poza Rica). Operation solo recibe en ubicaciones asignadas; seller sin permisos nuevos.

### Rendimiento del panel (2026-10-05)

- El layout del panel ya **no** carga catálogo ni directorio de usuarios en cada navegación: solo la sesión
  verificada. Productos e Inicio cargan el catálogo en su propia página (`getLiveCatalogSnapshot`).
- Consultas independientes en paralelo (perfil + ubicaciones; detalle de compra + listas del borrador).
  Detalle de compra: de 11 a 6 consultas, ~650 ms → ~360–400 ms en caliente.
- La latencia normal la domina el Supabase remoto (~100–130 ms por consulta); dentro de PostgreSQL las RPC de
  compras tardan < 20 ms. No hizo falta agregar índices. La conciliación no se ejecuta al abrir el detalle.
- Lección: no dejar procesos `next dev` huérfanos tras pruebas (al cortar una tarea en segundo plano, terminar
  el árbol de procesos); uno huérfano degradado causó navegaciones de 30–180 s.
- Regresión: `tests/e2e/purchasing-perf.test.mjs`.

### Tipos

- `src/types/database.types.ts`: contrato de la base. Hoy escrito a mano a partir de las migraciones;
  **regenerar** con `npm run db:types` (local) o `npm run db:types:linked` en cuanto haya base.
- `src/types/domain.ts`: tipos de la UI (se conservan).
- `src/lib/supabase/mappers.ts`: única frontera de conversión (p. ej. `operation` → `operacion`). Los componentes
  nunca reciben filas crudas.

### Pendientes técnicos de la integración

- Node 20: `@supabase/supabase-js` avisa que dejará de soportarlo; recomendado Node 22 LTS (no se cambió).
  Los scripts Node (`test:users`, `test:rls`) usan `--experimental-websocket` porque Node 20 no trae WebSocket
  nativo; el servidor de Next funciona sin esa bandera (verificado contra la base real).
- `priority` de `next/image` está deprecado en Next 16 (usar `preload`); sigue funcionando.
- Subida de fotos: Server Action con FormData (`serverActions.bodySizeLimit = 8mb`), validación de tipo y tamaño en
  servidor; ruta `productId/uuid.ext`. Si falla el registro en la tabla, se borra el archivo subido.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Desarrollo en http://localhost:3000 (demo activo) |
| `npm run lint` | ESLint (config Next core-web-vitals + TS) |
| `npm run typecheck` | `next typegen` + `tsc --noEmit` |
| `npm run build` | Build de producción (demo inactivo salvo que se fuerce) |
| `npm run check` | lint + typecheck + build |
| `npm run db:start` / `db:stop` | Supabase local (requiere Docker Desktop) |
| `npm run db:reset` | Recrea la base local desde `supabase/migrations` |
| `npm run db:push` | Aplica migraciones al proyecto enlazado (`supabase link`) |
| `npm run db:types` / `db:types:linked` | Regenera `src/types/database.types.ts` |
| `npm run test:users` | Crea usuarios de prueba (exige `MOR_SUPABASE_ENV=development`) |
| `npm run test:rls` | Pruebas de seguridad directas contra Supabase |
| `npm run test:panel` | Qué HTML/RSC recibe cada rol (requiere servidor en marcha) |
| `node --experimental-websocket scripts/dev/check-leftovers.mjs` | Informe de solo lectura: datos temporales que hayan quedado tras las pruebas |
