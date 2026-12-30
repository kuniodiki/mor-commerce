# Handoff de sesión — MÓR Commerce

Estado al **2026-10-05**. Sirve para retomar el trabajo sin el historial del chat. No contiene secretos,
correos reales, contraseñas, tokens ni valores de `.env`.

Referencias: `docs/MOR-PLAN.md` (plan), `docs/TASKS.md` (progreso), `docs/ARCHITECTURE.md`,
`docs/DATA-MODEL.md`, `docs/SECURITY.md`, `docs/INVENTORY-3A-DESIGN.md`, `docs/PURCHASING-3B-DESIGN.md`,
`docs/BRAND.md`, `CLAUDE.md`.

> **Actualización 2026-12-29:** la Fase 3B ya está en `main` (`bd50663`), con tag `phase-3b-complete` y desplegada; lo que
> abajo dice "sin commit" es histórico. El catálogo tiene 61 productos nuevos en borrador (ver `docs/TASKS.md`).
> El proyecto de Supabase se pausa por inactividad (síntoma: `ENOTFOUND`); lo reactiva el propietario en el Dashboard.

---

## 1. Git

- Estable: `main` = `origin/main` = `8de4c05`, tag `phase-3a-complete` (Fase 3A).
- Rama de trabajo: `feat/phase-3b-purchasing` (desde `8de4c05`), **Fase 3B completa sin commit**, esperando
  aprobación del propietario para commit, merge `--no-ff` y push.
- Remoto: `origin` = `https://github.com/kuniodiki/mor-commerce.git` (privado). Ramas locales anteriores
  conservadas.

## 2. Fases

| Fase | Estado |
|---|---|
| 0–2, recuperación de contraseña, catálogo para operation | Hechas y desplegadas |
| 3A — Inventario inicial y movimientos | Hecha, desplegada (`8de4c05`), tag `phase-3a-complete` |
| 3B — Proveedores, compras y recepciones | Terminada funcionalmente, QA manual OK, sin commit |
| 3C — Costos reales / landed cost | Pendiente (no iniciar sin instrucción) |
| 4–6 | Pendientes |

## 3. Decisiones de negocio vigentes

- Operación real actual: **solo Poza Rica**. Puebla y Xalapa existen en el modelo para expansión.
- Roles: Kunio `admin`; esposa `operation` (Poza Rica); `seller` sin permisos nuevos desde Fase 2.
- Canales futuros (local, Instagram, WhatsApp, Facebook) **no** son ubicaciones; consumen el inventario de
  Poza Rica.
- `operation` gestiona catálogo, registra el conteo inicial (una vez por variante/ubicación) y recibe
  mercancía en sus ubicaciones, declarando disponible/dañado solo en el acto de recepción. No ve costos, no
  ajusta inventario, no crea proveedores ni modifica órdenes.
- Solo admin: costos, usuarios, roles, ubicaciones, ajustes y reclasificación de inventario, proveedores,
  órdenes, cierres/cancelaciones y correcciones de recepción.
- Compras (3B): proveedor = tienda concreta (`kind` = origen, p. ej. `aliexpress`); referencia externa única por
  proveedor para siempre; una ubicación destino por orden; MXN/USD en unidades menores, sin conversión;
  costo 0 válido y distinto de “no capturado”; si una línea excede lo pendiente se rechaza toda la recepción;
  variante “Sin contar” bloquea la recepción; ninguna orden se borra (se cancela con motivo).
- Dinero en enteros (unidades menores); fechas UTC en base y `America/Mexico_City` en pantalla.

## 4. Supabase y Netlify

- Supabase (proyecto compartido con Netlify): **11 migraciones**, local = remoto. Auth sin cambios (registro
  desactivado, contraseña mínima 10, redirect URLs de Netlify y localhost).
- Netlify (`https://mor-commerce.netlify.app`) sirve `8de4c05` (3A). Las migraciones de 3B ya están aplicadas
  y son aditivas: el deploy actual no las usa y sigue funcionando.
- Datos actuales: producto real “Anillo Mariposa” (A001-2, con foto) con inventario 9/3 en Poza Rica; producto
  “Prueba” (archivado); 5 cuentas (4 `.test` + admin real). Sin proveedores ni compras (el fixture QA de 3B se
  eliminó por IDs exactos y el saldo de Anillo se restauró a su estado previo al QA de 3B).
- Pendiente de decisión: el inventario 9/3 de Anillo proviene del QA de 3A (apertura con cuenta `.test` +
  ajustes). Se conserva; corregir con ajustes de admin al hacer el conteo físico real.

## 5. Arquitectura relevante

- Autorización en base (RLS, grants, RPC `SECURITY DEFINER` con `search_path = ''`) y en servidor
  (`requireStaff`, `requireAdmin`, `requireCatalogManager`, `requireReceiver` y sus `assert*`).
- Inventario (3A): documentos + ledger inmutable + balances proyectados; RPC `inventory_*`.
- Compras (3B): 26 funciones (16 RPC + 10 internas); costos en `private.purchase_order_item_costs`;
  `quantity_received` es resumen/caché; recepciones y correcciones son la evidencia histórica y generan
  documentos del ledger de 3A; conciliaciones `admin_inventory_reconciliation` y `admin_purchase_reconciliation`
  (solo lectura).
- Rendimiento: el layout del panel solo usa la sesión; el catálogo lo cargan Productos e Inicio; consultas
  independientes en paralelo. Detalle de compra ~360–400 ms en caliente (6 consultas).

## 6. Pruebas (última corrida, servidor limpio)

| Comando | Resultado |
|---|---|
| `npm run check` | OK |
| `npm run test:rls` | 178/178 |
| `npm run test:panel` | 63/63 |
| Conciliación de inventario y de compras | 0 diferencias |
| `scripts/dev/check-leftovers.mjs` | Sin restos temporales |

Salvaguardas de pruebas (base compartida): `MOR_SUPABASE_ENV=development`; limpieza solo por IDs exactos y
namespace de la ejecución; `tests/helpers/real-data-guard.mjs` verifica que todo lo previo sigue presente;
suites en serie.

## 7. Problemas conocidos y lecciones

- Un `next dev` en segundo plano que queda huérfano (al cortar la tarea muere solo la shell) se degrada y hace
  que el panel tarde 30–180 s. Al terminar, cerrar el **árbol** de procesos (`taskkill /T`).
- Límite de correos de Supabase (`429`) si se repite `test:panel` muchas veces (suite de recuperación).
- Node 20: scripts con `--experimental-websocket`; recomendado Node 22.
- Heredocs complejos fallan en Git Bash: escribir scripts con la herramienta de archivos.

## 8. Restricciones de seguridad

- Nunca secretos en código, Git, consola ni docs; secret key solo en servidor/scripts locales.
- No pedir ni usar contraseñas/tokens del propietario; no iniciar sesión con cuentas reales.
- No cambiar Dashboard de Supabase, DNS ni Netlify; migraciones nuevas, aditivas y con dry-run.
- No tocar datos reales en pruebas; no usar datos reales en fixtures.
- Git: sin commit/merge/push sin aprobación; sin force push; no borrar ramas.

## 9. Próximos pasos

1. Aprobación del propietario → commit en `feat/phase-3b-purchasing`, merge `--no-ff` a `main`, push,
   verificación en Netlify, tag de Fase 3B si se pide.
2. Conteo físico real de Poza Rica (y corrección del inventario QA de Anillo con ajustes de admin).
3. Fase 3C (costo puesto) solo cuando el propietario la defina.

## 10. Comandos

```bash
npm run check
npm run test:rls
npm run dev            # requerido por test:panel; cerrar el árbol de procesos al terminar
npm run test:panel
node --experimental-websocket scripts/dev/check-leftovers.mjs
npx supabase migration list
npx supabase db push --dry-run
```
