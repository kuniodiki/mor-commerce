# Handoff de sesión — MÓR Commerce

Estado al **2026-10-04**. Sirve para retomar el trabajo sin el historial del chat. No contiene secretos,
correos reales, contraseñas, tokens ni valores de `.env`.

Documentación de referencia: `docs/MOR-PLAN.md` (plan y reglas de negocio), `docs/TASKS.md`,
`docs/ARCHITECTURE.md`, `docs/DATA-MODEL.md`, `docs/SECURITY.md`, `docs/BRAND.md`, `CLAUDE.md`.

---

## 1. Rama actual y commit base

- Commit base: `3ec5ca8` — `merge: allow operation catalog management` (`main` = `origin/main`).
- Rama de trabajo de la Fase 3A: `feat/phase-3a-inventory`, creada desde `3ec5ca8`.
- Remoto: `origin` = `https://github.com/kuniodiki/mor-commerce.git` (privado).
- Fase 3A **implementada y probada** en esa rama, **sin commit** (pendiente de aprobación del propietario).

## 2. Objetivo de la Fase 3A — Inventario inicial y movimientos (APROBADO)

Poder cargar correctamente el inventario físico que MÓR ya tiene en Poza Rica.

Flujo operativo: Producto → Variante/SKU → Precio → Foto → Conteo físico → Registrar inventario inicial →
Consultar existencias. La cuenta `operation` (esposa de Kunio) da de alta productos y registra el conteo
físico inicial desde el local.

Implementar:

- balances por variante + ubicación: `available`, `reserved`, `in_transit`, `damaged` (en 3A se usan
  `available` y `damaged`; `reserved` e `in_transit` quedan preparados);
- ledger de movimientos inmutable (no se edita ni se elimina);
- apertura de inventario explícita por variante + ubicación: una sola vez, transaccional, auditable e
  idempotente; distingue “nunca contado” de “contado y en cero” (no basta `stock = 0`);
- ajustes administrativos (solo admin);
- reclasificación disponible ↔ dañado;
- conciliación movimientos ↔ saldos;
- pantalla real `/panel/inventario`.

NO implementar en 3A (siguientes subfases): proveedores, compras, AliExpress, órdenes de compra,
recepción de compras, importación, gastos, costo puesto en México, costo promedio ponderado, ventas,
pagos, reservas de redes, transferencias, devoluciones.

### Pruebas mínimas exigidas para cerrar 3A

1. Variante sin conteo → “Sin contar”.
2. Operation PZR registra apertura de 5 → disponible 5.
3. Mismo idempotency key repetido → sigue 5.
4. Segunda apertura distinta → rechazada.
5. Operation intenta Xalapa → rechazo.
6. Seller intenta apertura → rechazo.
7. Inactivo intenta apertura → rechazo.
8. Apertura 7 disponibles + 1 dañada → 7/1.
9. Apertura 0 → inicializado y agotado.
10. Admin ajuste +2.
11. Admin ajuste −3.
12. Negativo imposible.
13. Operation no puede ajustar después de la apertura.
14. available → damaged conserva el total.
15. damaged → available conserva el total.
16. Escritura directa a balances rechazada.
17. Escritura directa a movimientos rechazada.
18. El historial registra actor, motivo y fecha.
19. Conciliación ledger/balance correcta.
20. Concurrencia no produce negativos.
21. Usuario anónimo no ve cantidades internas.

Además, todas las suites anteriores deben seguir pasando.

## 3. Decisiones de negocio aprobadas

- Operación actual: **solo Poza Rica** (ahí está el inventario físico). Puebla y Xalapa se mantienen en
  el modelo para expansión futura; no se desarrolla operación multi-ciudad todavía.
- Roles actuales: Kunio = `admin`; esposa = `operation` (asignada a Poza Rica). `seller` existe para el
  futuro.
- Canales futuros de venta: local físico, Instagram, WhatsApp, Facebook. **Los canales NO son
  ubicaciones de inventario**; todos consumirán el mismo inventario de Poza Rica.
- Inventario (3A):
  - `operation` registra la **apertura** solo en sus ubicaciones asignadas (hoy Poza Rica), para
    variantes existentes y si aún no existe apertura para esa variante/ubicación. Puede abrir con piezas
    disponibles y dañadas (7 + 1 → disponible 7, dañado 1, físico 8).
  - Después de la apertura, `operation` NO modifica el stock.
  - Solo `admin` hace ajustes (pieza encontrada, faltante, corrección de conteo, dañada, recuperada).
  - Toda corrección genera movimientos; los balances nunca se editan directamente, y el navegador nunca
    escribe balances ni movimientos.
  - Movimiento, campos mínimos: variante, ubicación, tipo, bucket afectado, delta, actor, motivo,
    referencia opcional, idempotency key, timestamp UTC. Inmutables.
- **`operation` gestiona el catálogo** (productos, variantes, SKU, precio de venta, fotos, estado,
  publicación). Esto sustituye la fila “Catálogo y precios: Consultar” de `MOR-PLAN.md §5`.
- Siguen **solo admin**: costos y margen, usuarios, invitaciones, roles, ubicaciones, categorías,
  colecciones, borrar productos (solo borradores) y variantes, bucket `private-files`, matriz de
  permisos, ajustes de inventario.
- `operation` **no** es admin. En el panel solo se invita/asigna `operation` o `seller`; un admin solo se
  crea con el procedimiento SQL protegido (`docs/SECURITY.md`). Los usuarios no se borran: se desactivan.
- Para retirar una variante, `operation` la marca como inactiva.
- Dinero en centavos enteros; precio `null` = “Precio por confirmar”; nunca $0.
- Costos en `private.variant_costs`, separados del catálogo y de las consultas de vendedor.
- Reglas de compras y costo del plan (`MOR-PLAN.md §7`) aplican a subfases posteriores, no a 3A.
- Monogramas: “Propuesta pendiente de aprobación”, `approved: false`, sin uso.
- Datos demo y reales nunca se mezclan (`NEXT_PUBLIC_DATA_SOURCE` = `demo` | `supabase` | `none`). Sin
  `localStorage` para auth, inventario, ventas ni permisos. Acciones no implementadas muestran
  “Disponible en una siguiente fase”, nunca un éxito simulado.

## 4. Estado de Supabase y Netlify

**Supabase** (proyecto `nrrtcktcdvdmfwocoldb`, el mismo para desarrollo local y para Netlify):

- 9 migraciones aplicadas, local = remoto (2 de Fase 3A).
- Auth: registro público desactivado; contraseña mínima 10; `site_url` = dominio de Netlify;
  redirect URLs = dominio de Netlify `/**` y `http://localhost:3000/**`. Leído con
  `supabase config diff`; **no se modificó el Dashboard**.
- SMTP: el de Supabase (limitado). SMTP propio pendiente antes de invitar a personas externas.
- Datos: producto real “Anillo Mariposa” (archivado) y su foto, 5 cuentas (4 de prueba
  `@mor-commerce.test` + 1 admin real), categorías y 3 ubicaciones. Más lo que el propietario haya
  creado en la prueba manual de `operation` (“Prueba”, archivado: no lo crearon las pruebas, no se toca).
  Tablas de inventario vacías (las pruebas limpian lo suyo).

**Netlify** (`https://mor-commerce.netlify.app`):

- Despliega `main` desde GitHub. Variables configuradas por el propietario (incluida
  `NEXT_PUBLIC_SITE_URL`).
- Deploy de `3ec5ca8` **confirmado manualmente** por el propietario.
- Cuenta `operation` **probada manualmente desde el celular con éxito**: entra al panel, ve Productos,
  crea producto, variante/SKU, precio, sube foto desde el celular, marca principal, activa, publica, lo
  ve en la web y despublica. Confirmado que NO tiene gestión de usuarios, matriz de permisos, costos,
  privilegios de admin ni botones de borrado.

## 5. Migraciones y compatibilidad con el deploy

| Migración | Contenido | Estado |
|---|---|---|
| `20261003120000_identity_and_locations.sql` | Esquema `private`, roles, perfiles, ubicaciones, asignaciones, helpers, RLS | Aplicada |
| `20261003120100_catalog.sql` | Categorías, colecciones, productos, variantes, imágenes, `private.variant_costs`, reglas de publicación | Aplicada |
| `20261003120200_storage.sql` | Buckets `product-images` (público) y `private-files` | Aplicada |
| `20261003120300_reference_data.sql` | Categorías y ubicaciones PZR/PUE/XAL | Aplicada |
| `20261003130000_catalog_admin_rpcs.sql` | `admin_set_primary_image`, `admin_reorder_product_images` | Aplicada (heredadas) |
| `20261003140000_user_admin.sql` | Directorio y gestión de usuarios, provisión de invitados | Aplicada |
| `20261004120000_operation_catalog.sql` | `private.can_manage_catalog()`, políticas de catálogo y Storage, RPC `catalog_*` | Aplicada |
| `20261004130000_inventory_ledger.sql` | Fase 3A: documentos, ledger, balances, triggers, RLS, RPC `inventory_*` y conciliación | Aplicada (dry-run revisado: solo objetos nuevos) |
| `20261004140000_inventory_idempotency_race.sql` | Fase 3A: re-comprobación de idempotencia en reintentos simultáneos | Aplicada (solo `CREATE OR REPLACE` de 3 RPC nuevas) |

Compatibilidad de 3A con `3ec5ca8`: solo crea tipos, tablas, funciones, políticas y grants nuevos; el
deploy actual no los usa. Única interacción: FK `RESTRICT` desde inventario hacia variantes/ubicaciones/
perfiles, que solo actúa cuando ya existe inventario (bloquea borrar esa variante/producto).

Las RPC `admin_set_primary_image` y `admin_reorder_product_images` se conservaron por compatibilidad con
el deploy anterior. Como `3ec5ca8` (que usa `catalog_*`) ya está desplegado, pueden retirarse en una
migración posterior; no forma parte de 3A.

**Base compartida:** el mismo Supabase lo usa Netlify. Toda migración de 3A debe ser aditiva, compatible
hacia atrás y revisada con `db push --dry-run` antes de aplicarse. No eliminar ni renombrar estructuras
usadas por el deploy actual.

## 6. Archivos principales

- Supabase: `supabase/migrations/*`, `src/lib/supabase/{env,client,server,admin,proxy,mappers}.ts`,
  `src/proxy.ts`, `src/types/database.types.ts`.
- Auth y sesión: `src/lib/auth/{session,actions,recovery,messages}.ts` (`requireStaff`, `requireAdmin`,
  `requireCatalogManager`, `assertAdmin`, `assertCatalogManager`).
- Permisos: `src/lib/permissions.ts` (server-only), `src/lib/roles.ts` (cliente, solo el rol propio).
- Catálogo: `src/lib/catalog/{admin-actions,parse}.ts`, `src/lib/data/catalog-admin.ts`,
  `src/components/panel/catalog/*`, rutas `src/app/panel/(app)/productos/*`.
- Usuarios: `src/lib/users/{admin-users,admin-actions}.ts`, `src/components/panel/settings/*`.
- Rutas de auth: `src/app/panel/{login,auth/confirm,auth/callback,auth/recovery,forgot-password,reset-password,cuenta/contrasena}`.
- Pruebas: `tests/rls/*.test.mjs`, `tests/e2e/*.test.mjs`, `tests/helpers/{real-data-guard,inventory-fixture}.mjs`,
  `scripts/dev/{env,setup-test-users,check-leftovers}.mjs`.
- Fase 3A (nuevos): `supabase/migrations/20261004130000_inventory_ledger.sql`,
  `supabase/migrations/20261004140000_inventory_idempotency_race.sql`, `src/lib/data/inventory.ts`,
  `src/lib/inventory/actions.ts`, `src/components/panel/inventory/{inventory-list,inventory-forms}.tsx`,
  `src/app/panel/(app)/inventario/page.tsx` (reescrita), `src/app/panel/(app)/inventario/historial/page.tsx`,
  `tests/rls/inventory.test.mjs`, `tests/e2e/inventory-panel.test.mjs`, `docs/INVENTORY-3A-DESIGN.md`.
- Fase 3A (modificados): `src/types/database.types.ts`, `src/lib/{roles,permissions}.ts` (`inventory.open`),
  `src/lib/catalog/parse.ts` (mensaje de borrado bloqueado), `src/components/panel/catalog/product-editor.tsx`,
  las 6 suites anteriores (salvaguarda), `package.json` (suites en serie), docs.

## 7. Terminado

- Fases 0 y 1: estructura, marca oficial, web pública, shell del panel y POS demo.
- Fase 2 (tag `phase-2-complete`): Supabase Auth SSR, roles, ubicaciones, RLS, costos protegidos,
  Storage, CRUD de catálogo, gestión de usuarios e invitaciones, primer admin real.
- Recuperación de contraseña (`2173aa9`).
- `operation` gestiona el catálogo (`7eabeb0`, merge `3ec5ca8`), desplegado y probado manualmente.
- Fase 3A (sin commit): modelo, migraciones aplicadas, RPC, Server Actions, `/panel/inventario`,
  historial, conciliación, salvaguardas de pruebas y documentación.

## 8. En progreso

- Nada en código. Fase 3A completa en `feat/phase-3a-inventory`, esperando revisión del propietario
  (incluida una revisión visual de `/panel/inventario` en el celular con la cuenta `operation`).

## 9. Falta

1. Aprobación de la Fase 3A → commit, merge `--no-ff` a `main`, push y verificación en Netlify.
2. Subfases siguientes de la Fase 3 (proveedores, compras, recepciones, costo promedio), Fase 4 (POS
   real, transferencias, devoluciones), Fase 5 (reportes), Fase 6 (puesta en marcha).
3. Migración que retire las RPC `admin_set_primary_image` / `admin_reorder_product_images` (fuera de 3A).
5. Técnicos: Node 22 LTS, 5 vulnerabilidades high de `npm audit` (sin `--force`), SMTP propio.

## 10. Pruebas ejecutadas (Fase 3A, sobre `feat/phase-3a-inventory`)

| Comando | Resultado |
|---|---|
| `npm run check` (lint + typecheck + build) | OK |
| `npm run test:rls` | 123/123 (85 anteriores + 38 de inventario); repetido 3 veces tras la corrección |
| `tests/rls/inventory.test.mjs` sola | 38/38 en 5 corridas consecutivas |
| `npm run test:panel` (con `npm run dev`) | 47/47 (35 anteriores + 12 de inventario) |
| `supabase db push --dry-run` antes de cada migración | Solo la migración nueva; revisada como aditiva |
| `scripts/dev/check-leftovers.mjs` | 0 productos temporales; inventario vacío; 5 cuentas (4 `.test`) |
| Salvaguarda de datos reales en cada suite | Todo lo existente antes sigue presente |

Las 21 pruebas mínimas de §2 están cubiertas en `tests/rls/inventory.test.mjs` (numeradas 1–21).
No se hizo revisión visual en navegador (requeriría cargar credenciales de prueba en la conversación):
la UI se verificó por build, HTML/RSC entregado por rol y Server Actions directas.

Validado manualmente por el propietario (antes de 3A): login real, invitación, admin real, deploy de
`3ec5ca8` y flujo completo de catálogo con `operation` desde el celular.

## 11. Problemas encontrados y solución

- Node 20 no tiene WebSocket nativo → scripts con `node --experimental-websocket` (o Node 22).
- Las pruebas directas de Server Actions pasaban por un motivo equivocado (FormData vacío) → campos con
  prefijo `_1_` y control positivo. IDs de acciones pasadas como props: buscarlos en el payload RSC.
  Redirecciones: header `x-action-redirect`.
- Tipos obsoletos en `.next/dev` tras mover rutas → borrar `.next/dev`.
- Aviso de React por `encType` en formularios con acción → se quitó `encType`.
- `supabase db query --linked "<sql>"` perdía el SQL → usar `-f archivo.sql`.
- Heredocs complejos fallan en Git Bash → escribir scripts/archivos con la herramienta de escritura.
- Puerto 3000 ocupado por un proceso huérfano → detenerlo antes de `npm run dev`.
- Desbordes a 360 px y menú móvil con altura 0 (`backdrop-filter` del header) → corregidos.
- Retirar RPC `admin_*` habría roto el deploy anterior → se conservaron.
- Netlify no publica estados en GitHub → el deploy se confirma en el panel de Netlify.
- **3A, carrera de idempotencia**: reintentos simultáneos con la misma clave podían responder “ya tiene
  conteo” / “negativo” en vez del resultado original (sin duplicar stock). Reproducido con prueba de
  regresión, corregido con la migración `20261004140000` (re-comprobación tras conflicto/bloqueo).
- **3A, límite de correos de Supabase** (`429 over_email_send_rate_limit`) al repetir `test:panel` (la suite
  de recuperación envía correos): esperar unos minutos entre corridas completas.
- **3A, lint** “setState dentro de un efecto” en la clave de idempotencia del formulario → patrón de ajuste
  de estado durante el render.
- **3A, prueba e2e**: la lista abre en “Sin contar” mientras queden variantes sin conteo; la prueba revisa
  los datos de la fila en lugar del enlace visible.

## 12. Datos reales que NO deben tocarse

- La cuenta admin real (no `.test`): no modificar, no usar en pruebas, no iniciar sesión con ella, no
  escribir su correo ni su id en el repositorio, seeds, pruebas, SQL, logs ni documentación.
- Los usuarios `.test` existentes (se usan en pruebas, no se borran ni se reconfiguran).
- El producto “Anillo Mariposa” y su fotografía.
- Configuración de Auth en Supabase, configuración de Netlify y DNS.
- No usar datos reales en pruebas automatizadas: solo cuentas `@mor-commerce.test` (credenciales en
  `.env.test.local`, ignorado por git); las pruebas limpian lo que crean.

## 13. Restricciones de seguridad

- Nunca secretos en código, Git, consola ni documentación. `SUPABASE_SECRET_KEY` solo en servidor
  (`src/lib/supabase/admin.ts`, `server-only`); jamás service role en el navegador.
- No pedir, modificar ni usar la contraseña o tokens del propietario.
- No cambiar el Dashboard de Supabase, DNS ni Netlify; si hace falta, decirle al propietario qué cambiar.
- Autorización en base (RLS, grants, RPC con `search_path = ''`) y en servidor; nunca solo filtros
  visuales. Escrituras de inventario solo por RPC transaccionales e idempotentes; el cliente no edita
  balances, movimientos ni roles.
- Git: sin commit, merge ni push sin aprobación explícita; sin force push; no borrar ramas locales;
  trabajar en `feat/...` y fusionar a `main` con `--no-ff`.
- Una fase por vez; no marcar como probado lo que no se ejecutó.

## 14. Próximos pasos

1. El propietario revisa la Fase 3A (reporte + `docs/INVENTORY-3A-DESIGN.md`) y, si quiere, prueba
   `/panel/inventario` en local o tras el deploy con la cuenta `operation`.
2. Con aprobación: commit en `feat/phase-3a-inventory`, merge `--no-ff` a `main`, push normal, verificar
   Netlify (la base ya tiene las migraciones).
3. Conteo físico real de Poza Rica con la cuenta `operation`.
4. Siguiente subfase (por definir con el propietario): proveedores/compras/recepciones/costo.

## 15. Comandos de validación

```bash
npm run check                 # lint + typecheck + build
npm run test:rls              # RLS, CRUD, usuarios, catálogo de operation (+ inventario en 3A)
npm run dev                   # requerido por test:panel
npm run test:panel            # acceso al panel y recuperación (e2e)
npm run test:users            # (re)crea las cuentas .test de desarrollo
npx supabase migration list   # local vs remoto
npx supabase db push --dry-run
npx supabase config diff      # solo lectura de la config de Auth
git status -sb && git log --oneline -5
```

Los scripts de pruebas exigen `MOR_SUPABASE_ENV=development` y `.env.test.local` (no versionado).

## 16. Estado de git

- `main` = `origin/main` = `3ec5ca8` (verificado tras `git fetch`).
- Rama de trabajo: `feat/phase-3a-inventory` (desde `3ec5ca8`), con todos los cambios de 3A **sin commit**.
- Tag: `phase-2-complete`.
- Ramas locales conservadas: `feat/phase-2-supabase-auth` (`88b129f`), `feat/password-recovery`
  (`dbb4490`), `feat/operation-catalog` (`7eabeb0`).
- `docs/SESSION-HANDOFF.md` y `docs/INVENTORY-3A-DESIGN.md` son nuevos; irán en el commit de la Fase 3A.
