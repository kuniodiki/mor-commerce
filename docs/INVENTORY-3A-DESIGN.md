# Fase 3A — Diseño del modelo de inventario

Estado: **aprobado e implementado** (2026-10-04). Migraciones `20261004130000_inventory_ledger.sql` y
`20261004140000_inventory_idempotency_race.sql`, aplicadas. Alcance en `docs/SESSION-HANDOFF.md §2–§3`.
Sin proveedores, compras, costos, ventas, reservas ni transferencias.

## 1. Principios

- **Ledger primero:** cada cambio es una *operación* (documento) con una o más *líneas de movimiento*.
  Los balances son una proyección mantenida en la misma transacción que el movimiento.
- **Nada se escribe desde el navegador:** `authenticated` solo tiene `SELECT`. Toda escritura pasa por RPC
  `SECURITY DEFINER` (`search_path = ''`) que validan actor, rol, ubicación, datos e idempotencia.
- **Contado ≠ cero:** una variante está “contada” en una ubicación si y solo si existe su fila de balance
  (creada únicamente por la apertura). Sin fila = “Sin contar”. Fila con `available = 0` = “Agotado”.
- **Migración aditiva:** solo crea tipos, tablas, funciones, políticas y grants nuevos. No altera ni
  renombra nada que use el deploy actual.

## 2. Tipos nuevos

| Tipo | Valores | Uso en 3A |
|---|---|---|
| `inventory_bucket` | `available`, `reserved`, `in_transit`, `damaged` | `available` y `damaged` |
| `inventory_movement_type` | `opening`, `adjustment`, `reclassification` | Todos. Futuras subfases añaden valores (`purchase_receipt`, `sale`, `transfer_out`, …) con `ALTER TYPE … ADD VALUE` (aditivo) |
| `inventory_reason` | `opening_count`, `found`, `missing`, `count_correction`, `damaged`, `recovered` | Motivo estructurado; la nota libre complementa |

## 3. Tablas

### 3.1 `public.inventory_operations` — documento (uno por llamada a RPC)

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | uuid PK | `gen_random_uuid()` |
| `kind` | `inventory_movement_type` | not null |
| `variant_id` | uuid | not null, FK `product_variants` **ON DELETE RESTRICT** |
| `location_id` | uuid | not null, FK `locations` **ON DELETE RESTRICT** |
| `reason` | `inventory_reason` | not null |
| `note` | text | ≤ 500 caracteres |
| `reference` | text | opcional, ≤ 120 caracteres |
| `idempotency_key` | uuid | not null, **UNIQUE** |
| `request` | jsonb | not null — parámetros normalizados de la llamada (para comparar reintentos) |
| `result` | jsonb | not null — resultado devuelto (balances tras la operación) |
| `created_by` | uuid | not null, FK `profiles` RESTRICT (= `auth.uid()` del actor, nunca del cliente) |
| `created_at` | timestamptz | not null, `now()` (UTC) |

### 3.2 `public.inventory_movements` — ledger (líneas)

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | bigint identity PK | orden total del ledger |
| `operation_id` | uuid | not null, FK `inventory_operations` RESTRICT |
| `variant_id`, `location_id` | uuid | not null, FK RESTRICT |
| `movement_type` | `inventory_movement_type` | not null |
| `bucket` | `inventory_bucket` | not null |
| `delta` | integer | not null; **`delta <> 0` siempre**; en `opening`, `delta > 0` |
| `reason` | `inventory_reason` | not null (copia del documento) |
| `idempotency_key` | uuid | not null (copia del documento) |
| `created_by` | uuid | not null (copia) |
| `created_at` | timestamptz | not null (UTC) |

- Índice único parcial `(variant_id, location_id, bucket) WHERE movement_type = 'opening'`: una sola línea de
  apertura por bucket (segunda barrera además del PK de balances).
- Índice `(variant_id, location_id, id)` para historial y conciliación.
- La apertura registra una línea por bucket **con cantidad > 0**. Una apertura 0/0 no crea líneas: la
  demuestran el documento `opening` + la fila de balance (ajuste aprobado). La conciliación la cuadra
  (saldo 0 = suma vacía 0).

### 3.3 `public.inventory_balances` — proyección por variante + ubicación

| Columna | Tipo | Reglas |
|---|---|---|
| `variant_id`, `location_id` | uuid | **PK compuesta**, FK RESTRICT |
| `available`, `reserved`, `in_transit`, `damaged` | integer | not null default 0, **CHECK ≥ 0** cada uno |
| `on_hand` | integer generada | `available + reserved + damaged` (físico en la ubicación; tránsito no cuenta) |
| `opening_operation_id` | uuid | not null, UNIQUE, FK `inventory_operations` |
| `opened_by`, `opened_at` | uuid, timestamptz | not null |
| `last_movement_id` | bigint | FK `inventory_movements` |
| `updated_at` | timestamptz | not null |

- La fila **solo** la crea la apertura → su existencia = “inicializado”.
- `CHECK ≥ 0` hace imposible un negativo aunque falle una validación de la RPC.

### 3.4 Cantidades y unidad

Enteros en la unidad de inventario del producto (`piece`, `pair`, `set`): un par de aretes vendido por par
cuenta 1. Límite por operación: 0–100 000.

### 3.5 Efecto sobre el catálogo

FK `RESTRICT` (aprobado): una variante con documento, balance o movimientos no se puede borrar, ni el
producto que la contiene (el borrado en cascada falla). Se desactiva la variante o se archiva el producto,
conservando la trazabilidad. El editor explica el motivo (`23503` → “tiene inventario registrado…”). El
deploy actual no se ve afectado mientras no exista inventario para esa variante.

## 4. RPC previstas

Todas `SECURITY DEFINER`, `set search_path = ''`, `EXECUTE` solo para `authenticated` (revocado a
`public`/`anon`). Cada una es una sola transacción.

| Función | Quién | Qué hace |
|---|---|---|
| `inventory_open(variant, location, available, damaged, idempotency_key, note)` | admin u operation **activos** con la ubicación asignada (`can_manage_catalog()` + `has_location()`) | Apertura única: crea documento, 2 líneas y fila de balance |
| `inventory_adjust(variant, location, bucket, delta, reason, idempotency_key, note, reference)` | **solo admin** | Ajuste ± sobre `available` o `damaged` |
| `inventory_reclassify(variant, location, from_bucket, to_bucket, quantity, reason, idempotency_key, note)` | **solo admin** | Mueve piezas entre `available` ↔ `damaged`; 2 líneas (−q / +q), total físico igual |
| `inventory_history(location, variant, limit)` | admin; operation en su ubicación | Un renglón por documento (incluye aperturas en cero) con deltas por bucket y nombre del actor |
| `admin_inventory_reconciliation(location?)` | **solo admin** | Devuelve las diferencias ledger ↔ balance (vacío = concilia) |

Validaciones de `inventory_open`:

1. Sesión con perfil activo y rol `admin`/`operation` (seller, inactivo, anónimo → `42501`).
2. Ubicación asignada y activa (`operation` en Xalapa → `42501`).
3. Variante existente y activa; producto no archivado (→ `P0002`/`22023`).
4. `available`, `damaged` enteros 0–100 000.
5. Idempotencia (§6). 6. Sin apertura previa (→ `23505` “Esta variante ya tiene conteo inicial en esta ubicación”).

Validaciones de ajuste/reclasificación: admin activo; ubicación activa; balance existente (sin apertura →
`P0002` “Primero registra el conteo inicial”); bucket ∈ {`available`, `damaged`} (los otros quedan para
fases posteriores); `delta ≠ 0`; motivo coherente (`found` solo +, `missing` solo −, `count_correction` ±;
reclasificación: `damaged` para disponible → dañado, `recovered` para dañado → disponible,
`count_correction` en ambos); resultado ≥ 0 (→ `23514` “La operación dejaría existencias negativas”).

## 5. RLS y grants

| Tabla | anon | seller | operation | admin |
|---|---|---|---|---|
| `inventory_balances` SELECT | — (sin grant) | — (sin permisos nuevos en 3A) | sus ubicaciones | todas |
| `inventory_operations` SELECT | — | — | sus ubicaciones | todas |
| `inventory_movements` SELECT | — | — | sus ubicaciones | todas |
| INSERT / UPDATE / DELETE (las 3) | — | — | — | — (solo vía RPC) |

- `REVOKE ALL` a `anon` y `authenticated`; `GRANT SELECT` a `authenticated` + políticas.
- Defensa adicional: triggers que rechazan `UPDATE` de operaciones/movimientos **siempre** y
  `INSERT`/`DELETE` cuando el rol de la sesión es `anon` o `authenticated` (las RPC corren como
  propietario). En balances, cualquier escritura de `anon`/`authenticated` se rechaza.
- Mantenimiento: solo la clave secreta de servidor (nunca en el navegador) puede borrar filas; se usa
  únicamente para limpiar datos `.test` en las pruebas automatizadas.

## 6. Idempotencia

- La UI genera un `idempotency_key` (UUID) al abrir el formulario y lo conserva en reintentos y dobles toques.
- La RPC inserta el documento con `ON CONFLICT (idempotency_key) DO NOTHING`.
  - Si ya existía con el **mismo actor y la misma `request`** → devuelve el `result` guardado
    (`replayed: true`) sin crear movimientos.
  - Si existe con otro actor o datos distintos → `22023` “Clave de idempotencia reutilizada con otros datos”.
- Dos reintentos simultáneos con la misma clave: el segundo espera (índice único de la clave o bloqueo de
  la fila) y responde como reintento.
- **Hallazgo y corrección (migración `20261004140000`):** un reintento simultáneo podía pasar la primera
  comprobación antes de que el otro confirmara y luego ver el balance ya modificado, respondiendo “ya tiene
  conteo inicial” o “dejaría existencias negativas” en lugar del resultado original. Nunca se duplicó
  stock. Ahora la clave se vuelve a comprobar en la apertura cuando el balance ya existe y en
  ajuste/reclasificación después de obtener el bloqueo. Prueba de regresión: 6 reintentos simultáneos de
  −1 con 1 disponible (fallaba con `23514` antes de la corrección; pasa después).

## 7. Concurrencia

- Apertura: el PK `(variant_id, location_id)` de balances serializa; dos aperturas con claves distintas →
  una gana, la otra recibe `23505` y su transacción completa se revierte (sin documento huérfano).
- Ajuste y reclasificación: `SELECT … FOR UPDATE` sobre la fila de balance antes de validar; las
  operaciones sobre la misma variante/ubicación se ejecutan en serie. El `CHECK ≥ 0` es la última barrera.
- Prueba 20: N ajustes −1 simultáneos sobre `available = 3` → exactamente 3 éxitos, saldo 0, el resto `23514`.

## 8. Conciliación

Para cada balance y bucket: `balance.bucket = SUM(movements.delta)` del mismo `(variant, location, bucket)`.
También se verifica que cada balance tenga su documento de apertura y que no existan movimientos sin balance.
`admin_inventory_reconciliation()` devuelve solo las filas con diferencia; el panel del admin muestra
“Inventario conciliado” o la lista de diferencias.

## 9. Pantalla `/panel/inventario` (modo Supabase)

- Selector de ubicación limitado a las asignadas (operation: Poza Rica; admin: todas).
- Resumen: contadas, sin contar, agotadas; total disponible y dañado.
- Lista por variante (producto, SKU, acabado/talla): **Sin contar** · **Agotado** · disponible / dañado /
  total físico.
- **Registrar conteo inicial** (admin/operation, solo en filas sin contar): disponibles + dañadas + nota, con
  confirmación (“Disponible 7 · Dañado 1 · Total físico 8. Solo se registra una vez.”).
- Solo admin: **Ajustar** y **Reclasificar**, con motivo; estado de conciliación.
- Historial por variante: fecha (America/Mexico_City), tipo, bucket, delta, actor, motivo, nota.
- Seller: sin datos de inventario en 3A (aviso “se habilitará en una siguiente fase”). Modo demo: sin cambios.
- Permisos de UI: nuevo `inventory.open` (admin, operación); `inventory.adjust` sigue solo admin.

## 10. Pruebas

- `tests/rls/inventory.test.mjs` (38): las 21 pruebas de `SESSION-HANDOFF.md §2` + idempotencia con datos
  distintos, motivos, variante inactiva, producto archivado, borrado bloqueado, inmutabilidad para la
  clave de servidor, conciliación que detecta una alteración, concurrencia (aperturas, ajustes, reintentos).
- `tests/e2e/inventory-panel.test.mjs` (12): lo que recibe cada rol en `/panel/inventario` y las Server
  Actions llamadas directamente.

## 11. Salvaguardas de limpieza en la base compartida

La base de desarrollo es la misma que usa Netlify y contiene datos reales. Reglas obligatorias:

1. Los scripts se niegan a correr si `MOR_SUPABASE_ENV !== "development"` (`scripts/dev/env.mjs`).
2. Cada suite registra los IDs exactos que crea (producto, variantes, documentos devueltos por las RPC).
   Movimientos y balances se derivan **solo** de esos documentos/variantes.
3. La limpieza (`tests/helpers/inventory-fixture.mjs`) borra únicamente esos IDs, en orden balances →
   movimientos → documentos → producto, filtrando además por slug y prefijo de SKU de la ejecución.
4. Prohibido limpiar por fechas, patrones genéricos, categorías, nombres parciales o `DELETE` sin lista de IDs.
5. Antes de borrar se verifica que cada registro pertenece al namespace de la ejecución y que **no existía**
   antes de la suite. Si no se puede demostrar, no se borra y se reporta (`⚠ No se borraron…`).
6. `tests/helpers/real-data-guard.mjs`: foto de IDs al inicio de cada suite (productos, variantes,
   imágenes, archivos del bucket, cuentas Auth, documentos, movimientos, balances) y verificación al final
   de que todo lo anterior sigue presente. Todas las suites lo usan.
7. Las suites corren en serie (`--test-concurrency=1`) para que la foto de una no incluya datos temporales
   de otra.
8. Nunca se tocan la cuenta admin real, “Anillo Mariposa”, su imagen ni registros previos a la suite.
   `scripts/dev/check-leftovers.mjs` reporta (solo lectura) si quedó algo temporal.
9. La clave de servidor puede borrar filas de inventario (no `UPDATE` de documentos/movimientos, que el
   trigger impide a cualquier rol); se usa solo para estas limpiezas y nunca llega al navegador.
