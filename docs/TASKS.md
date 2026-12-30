# MÓR Commerce — Registro de progreso

Estados: **Hecho** · **En progreso** · **Pendiente** · **Bloqueado**
Última actualización: 2026-12-29 (carga inicial del catálogo en borrador; Fase 3B publicada).

## Resumen

| Fase | Estado |
|---|---|
| 0 — Preparación | **Hecho** (con pendientes externos: auditoría del sitio actual y activos de marca) |
| 1 — Web + UI + POS demo | **Hecho** · identidad con activos oficiales: **Hecho** (pendiente de commit) |
| 2 — Base y acceso (Supabase, Auth, RLS) | **Hecho** (2026-10-03) — rama `feat/phase-2-supabase-auth`, pendiente de commit/merge; 81/81 pruebas |
| 3A — Inventario inicial y movimientos | **Hecho** (tag `phase-3a-complete`) |
| 3B — Proveedores, compras y recepciones | **Hecho** (`bd50663`, tag `phase-3b-complete`, desplegada) |
| 3C — Costos reales / landed cost | Pendiente |
| 4–6 | Pendiente |

## Fase 0 — Preparación

| Tarea | Estado | Notas |
|---|---|---|
| Inspeccionar `MORJOYERIA` | Hecho | Solo contenía el plan maestro. Sin git, código, logo ni fotos |
| Plan maestro en `docs/MOR-PLAN.md` | Hecho | Movido desde la raíz (contenido sin cambios) |
| Inicializar git local | Hecho | Rama `main`, sin remoto |
| `.gitignore` con `.env*`, claves y secretos | Hecho | Verificado con `git check-ignore` |
| `.env.example` sin valores | Hecho | |
| Definir stack | Hecho | Next 16.3.8 + React 19 + TS + Tailwind 4 |
| Documentación base (BRAND, ARCHITECTURE, DATA-MODEL, TASKS, README) | Hecho | |
| Auditar sitio actual morjoyeria.com (stack, hosting, rutas, SEO) | Pendiente | No hay acceso al código; no se tocó el sitio publicado |
| Activos de marca reales en el proyecto | Hecho | Logos en `public/brand/logos/`; PDFs, README, tokens JSON y monogramas (propuesta) en `references/brand/` (no públicos) |

## Fase 1 — Web + UI + POS demo

| Tarea | Estado | Notas |
|---|---|---|
| Tokens de diseño centralizados | Hecho | `src/app/globals.css` |
| Componentes base (Button, Badge, Logo, ProductImage, pendientes) | Hecho | |
| Logo oficial integrado (sustituye marcador) | Hecho | `brandLogos` en `src/config/brand.ts`; negro en fondos claros, blanco en negro/vino |
| Marcadores de foto 4:5 reemplazables | Hecho | |
| Header/menú móvil, footer | Hecho | Corregido: el menú móvil se abría con altura 0 (backdrop-filter del header); ahora overlay a pantalla completa |
| Home (hero, categorías, colección, editorial, destacados, contacto) | Hecho | Frases oficiales del Brand Kit/catálogo; campaña sobre vino; separadores vino |
| `/colecciones`, `/categoria/[slug]`, `/producto/[slug]` | Hecho | Productos demo marcados |
| `/cuidados`, `/envios`, `/cambios`, `/contacto` | Hecho | Estructura con “Contenido pendiente” |
| Shell del panel (lateral escritorio, barra inferior móvil, hoja “Más”) | Hecho | |
| Inicio (dashboard demo) | Hecho | |
| Nueva venta — POS demo | Hecho | Buscar → variante → cantidad → ticket → pago → confirmar (no registra) |
| Ventas, Productos, Inventario (lectura demo) | Hecho | |
| Compras, Transferencias (estructura + flujo explicado) | Hecho | Acciones “Disponible en una siguiente fase” |
| Configuración (usuarios demo, ubicaciones, matriz de permisos) | Hecho | |
| Vista previa por rol (solo UI) | Hecho | No es autorización |
| Modo demo / sin demo | Hecho | Sin demo: estados vacíos y aviso en `/panel` |
| lint / typecheck / build | Hecho | Pasan (ver README) |
| Responsive 360/375/390/escritorio | Hecho | Sin desbordamiento horizontal en 17 rutas a 360 y 390px tras integrar logos |
| Contrastar UI con Brand Kit, ficha y catálogo | Hecho | Ver discrepancias en `docs/BRAND.md` |
| Favicon / icono de app | Bloqueado | Monograma pendiente de aprobación; se retiró el favicon por defecto de Next.js |
| Contacto confirmado (WhatsApp, Instagram, Facebook, web) | Hecho | Desde Brand Kit y `brand-tokens.json` |

## Pendientes de contenido real

| Elemento | Estado |
|---|---|
| Logo aprobado — PNG negro y blanco | Hecho (recibido) |
| Logo en SVG / vectorial | Pendiente — solo hay PNG |
| Logo vino | Pendiente — no existe variante |
| Versión canónica del logo negro | Hecho — decidido: logo negro espaciado (Brand Kit “Logo negro original”) |
| Aprobación del monograma M (favicon, icono) | Pendiente — propuesta pendiente de aprobación; `approved: false` |
| Fotografías de producto y editoriales | Bloqueado — los PDF solo contienen muestras, no inventario |
| Textos de marca | Parcial — frases oficiales aplicadas; párrafo editorial y textos de estado siguen provisionales |
| PDFs de referencia fuera de `public/` | Hecho — movidos a `references/brand/pdf/`; verificado que no se sirven por URL |
| Proporción de fotografía de producto | Hecho — decidido 4:5 |
| Productos reales, SKU, precios, materiales, medidas | Pendiente |
| Políticas de cuidados, envíos, cambios | Pendiente |
| Datos de contacto: correo y ciudad | Pendiente (WhatsApp, Instagram, Facebook y web ya confirmados) |
| Tipo de cada ubicación (bodega/custodia/vendedor/tienda) | Pendiente |
| Guía de tallas | Pendiente |

## Fase 2 — Base y acceso (**Hecho**, rama `feat/phase-2-supabase-auth`, pendiente de commit)

| Tarea | Estado | Notas |
|---|---|---|
| Rama de trabajo desde `6d6dd76` | Hecho | Commit pendiente de confirmación del propietario |
| Dependencias `@supabase/supabase-js`, `@supabase/ssr`, `server-only`, CLI `supabase` (dev) | Hecho | |
| Proyecto Supabase de **desarrollo** | Hecho | `nrrtcktcdvdmfwocoldb` (enlazado con `supabase link`) |
| Migraciones (6) aplicadas | Hecho | local = remoto; reconstruible desde `supabase/migrations` |
| Tipos `database.types.ts` | Hecho | Generados desde la base real |
| RLS + grants + RPC admin + costos en `private` | Hecho y **probado** | `npm run test:rls` 60/60 |
| Registro público desactivado | Hecho y **probado** | `signup_disabled` |
| Usuarios de prueba (admin, operación PZR, vendedor PUE, inactivo) | Hecho | **Solo desarrollo**, no operativos. `npm run test:users`; `*@mor-commerce.test`; contraseñas en `.env.test.local` (ignorado) |
| Escalamiento de privilegios (rol, activo, ubicaciones, escrituras protegidas, Storage) | Hecho y **probado** | |
| Clientes navegador / servidor / público / admin server-only | Hecho | |
| `src/proxy.ts` (refresco de sesión, redirección optimista) | Hecho y probado | Sin sesión `/panel/*` → `/panel/login` |
| `requireStaff`/`requireAdmin` en layout y cada página | Hecho | |
| Login, logout, confirmación de invitación, definir contraseña | Hecho | Login real verificado manualmente por el propietario |
| Origen de datos demo / supabase / none | Hecho y probado | Con Supabase no aparece ningún dato demo |
| Catálogo público desde Supabase (`anon`) | Hecho y probado | Categorías reales; producto demo → 404 |
| CRUD admin: listar, crear borrador, editar, variantes, subir foto, ordenar, principal, activar/archivar, publicar/despublicar, borrar borrador | Hecho | Operaciones de base/Storage probadas (`catalog-crud.test.mjs`); UI verificada manualmente por el propietario |
| Panel en modo real: Inicio, Productos, Configuración | Hecho | POS/Ventas/Inventario: “Disponible en la Fase 3/4” |
| Configuración por rol (hallazgo de revisión): seller/operation solo “Mi cuenta”; matriz server-only | Hecho y **probado** | `npm run test:panel` 21/21 |
| Gestión de usuarios (admin): directorio con correo, rol, estado, ubicaciones; cambiar rol/ubicaciones/estado con confirmación | Hecho y **probado** | RPC transaccionales; `user-admin.test.mjs` + Server Actions directas |
| Invitación (Server Action + Admin API server-only, compensación si falla) | Hecho y **probado** | Validada de extremo a extremo con una invitación real (correo recibido, contraseña, acceso como operation) |
| Aceptar invitación (plantilla estándar) → definir contraseña → panel | Hecho y **probado** | Validado manualmente por el propietario |
| Crear/promover admin solo por procedimiento protegido (SQL del propietario) | Hecho | Documentado en `docs/SECURITY.md` |
| Primer admin real | Hecho | Cuenta real promovida con el procedimiento protegido; verificada con RLS. Sin datos reales en el repo |
| Contraseña mínima 10 en el Dashboard | Hecho | Verificado con `supabase config diff` |
| SMTP propio (para invitar fuera del equipo de Supabase) | Opcional | Necesario antes de invitar a vendedores externos |
| Node 22 LTS | Pendiente (decisión, no bloquea) | Ver pendientes técnicos |

## Mejoras posteriores a Fase 2

| Tarea | Estado | Notas |
|---|---|---|
| Recuperación de contraseña (“Olvidé mi contraseña”) | Hecho, **probado** y desplegado (`2173aa9`) | PKCE; respuesta neutra; sesión de recuperación verificada por `amr`; `test:panel` 29/29. Desplegado en Netlify |
| `operation` gestiona el catálogo (productos, variantes, precios, fotos, publicación) | Hecho, **probado** y desplegado (`3ec5ca8`); prueba manual desde el celular OK | Costos, usuarios, roles, ubicaciones, borrados y bucket privado siguen solo admin. `test:rls` 85/85, `test:panel` 35/35 |

## Fase 3A — Inventario inicial y movimientos

Cerrada: merge `8de4c05`, tag `phase-3a-complete`. Diseño: `docs/INVENTORY-3A-DESIGN.md`.

| Tarea | Estado | Notas |
|---|---|---|
| Diseño del modelo (aprobado con ajustes) | Hecho | Documento + documento/ledger/balance, idempotencia, concurrencia, conciliación |
| Migración `20261004130000_inventory_ledger.sql` | Hecha y **aplicada** | Aditiva; dry-run revisado; compatible con `3ec5ca8` |
| Migración `20261004140000_inventory_idempotency_race.sql` | Hecha y **aplicada** | Corrige la respuesta de reintentos simultáneos con la misma clave (hallazgo de las pruebas) |
| RPC apertura / ajuste / reclasificación / historial / conciliación | Hecho y **probado** | `tests/rls/inventory.test.mjs` 38/38 (incluye las 21 pruebas mínimas) |
| Server Actions + `/panel/inventario` + `/panel/inventario/historial` | Hecho y **probado** | `tests/e2e/inventory-panel.test.mjs` 12/12. Revisión visual en celular: pendiente del propietario |
| Borrado bloqueado de variantes/productos con inventario | Hecho y **probado** | Mensaje claro en el editor |
| Salvaguarda de datos reales en todas las suites + limpieza por IDs exactos | Hecho | `tests/helpers/real-data-guard.mjs`, `tests/helpers/inventory-fixture.mjs`; suites en serie |
| Seller | Sin cambios | No recibe permisos de inventario en 3A |

## Fase 3B — Proveedores, compras y recepciones

En `main` (`bd50663`, tag `phase-3b-complete`). Diseño: `docs/PURCHASING-3B-DESIGN.md`. QA manual del propietario: OK.

| Tarea | Estado | Notas |
|---|---|---|
| Diseño (Gate 1 aprobado con ajustes) | Hecho | D1–D13 en el documento de diseño |
| Migraciones `20261005120000` (enums) y `20261005120100` (compras) | Hechas y **aplicadas** | Aditivas; dry-run revisado; compatibles con `phase-3a-complete` |
| Proveedores, órdenes, líneas, costos privados | Hecho y **probado** | Costos en `private.purchase_order_item_costs`; totales calculados en la base |
| Recepción parcial/completa con disponible/dañado + ledger de 3A | Hecho y **probado** | Idempotente; sin sobre-recepción concurrente; bloqueo de variantes “Sin contar” |
| Corrección/reverso administrativo de recepción | Hecho y **probado** | Solo admin, por bucket, compensatorio, inmutable |
| Conciliación de compras | Hecho y **probado** | `admin_purchase_reconciliation` (solo lectura) |
| Pantallas proveedores, compras y recepciones | Hecho y **probado** | `tests/e2e/purchasing-panel.test.mjs` 14/14 |
| Rendimiento del panel | Hecho | Detalle de compra 11 → 6 consultas; `tests/e2e/purchasing-perf.test.mjs` |
| Pruebas | Hecho | `tests/rls/purchasing.test.mjs` 55/55; `test:rls` 178/178; `test:panel` 63/63 |
| Fixture de QA manual | Eliminado | Por IDs exactos; saldo de Anillo Mariposa restaurado a su estado previo al QA de 3B (9/3) |

## Carga inicial del catálogo (2026-12-29)

| Tarea | Estado | Notas |
|---|---|---|
| Separar fotos compuestas | Hecho | 61 piezas; material local en `carga-inicial/` (ignorado por git) |
| Alta de 61 productos | Hecho y verificado | 33 anillos, 19 aretes, 9 pulseras; `scripts/dev/import-catalog.mjs`; todos en borrador, sin costo ni inventario |
| Precios públicos | Provisionales | Del propietario: anillos y aretes $250, pulseras grandes $300, medianas/chicas $200; collares $300 (aún sin piezas) |
| Revisar nombres, tamaños de pulsera, posibles repetidos (AN005/AN010, AN007/AN012) y publicar | Pendiente del propietario | Confirmar que las fotos correspondan a la pieza real |
| “Anillo Mariposa” (A001): foto es captura de otra tienda (muestra un brazalete) | Retirado de la web; corrección pendiente del propietario | Sigue activo en el panel, inventario sin cambios; misma pieza aparente que PU004 |
| Conteo físico | Pendiente | |

## Fase 3C — Costos reales / landed cost (Pendiente)

No implementado: flete internacional, impuestos, aranceles, comisiones, tipo de cambio, gastos prorrateados,
costo puesto por pieza, costo promedio, margen, rentabilidad, devoluciones físicas a proveedor.

## Fases 4–6
Ver `docs/MOR-PLAN.md §8`. Venta y transferencias reales (4), reportes y carga inicial (5), puesta en marcha (6).

## Pendientes técnicos

| Tarea | Estado | Notas |
|---|---|---|
| Node 22 LTS (supabase-js avisa que Node 20 queda obsoleto) | Pendiente | No se cambió la versión |
| Inventario de Anillo Mariposa en Poza Rica (9/3) proviene del QA de 3A (apertura con cuenta `.test` + ajustes) | Pendiente de decisión del propietario | Conservado; corregir con ajustes de admin cuando se haga el conteo físico real |
| Revisar 5 vulnerabilidades **high** de `npm audit` | Pendiente | Dependencias transitivas del scaffold. No se aplicó `npm audit fix --force` (forzaría cambios mayores de versión). Resolver antes de producción |

## Observaciones técnicas

- Existe un `package-lock.json` en `C:\Users\kunio` (fuera del proyecto); se fijó `turbopack.root` para que Next no lo tome como raíz. No se modificó ese archivo.
