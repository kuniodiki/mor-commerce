# Fase 3B — Proveedores, compras y recepciones (diseño)

Estado: **implementado** (Gate 1 aprobado con ajustes; QA manual OK, 2026-10-05). Base: `main` = `8de4c05` (tag `phase-3a-complete`).
Reutiliza el inventario de 3A (`docs/INVENTORY-3A-DESIGN.md`); no crea un segundo sistema de stock.

Fuera de alcance (Fase 3C o posterior): costo puesto (*landed cost*), prorrateo de flete, impuestos,
aranceles, gastos aduanales, comisiones, conversión de moneda / tipo de cambio, costo promedio ponderado,
margen, rentabilidad, devoluciones a proveedor (devolución física, reembolso, crédito, reemplazo,
logística inversa), importación automática o scraping de AliExpress.

---

## 1. Principios

1. **Una orden no mueve stock.** Solo una recepción confirmada suma a `available`/`damaged`, en la misma
   transacción que registra la recepción y sus movimientos de ledger.
2. **Costo de compra ≠ costo puesto.** 3B guarda el *purchase unit cost* (lo pagado al proveedor por pieza,
   en la moneda original). El *landed cost* (3C) se calculará después; no se mezcla ni se escribe en
   `private.variant_costs`.
3. **Costos privados por diseño de esquema**: viven en `private` y solo salen por RPC de admin.
4. **Operation trabaja con RPC sanitizadas**: no recibe `SELECT` sobre tablas de compras.
5. **Todo cambio de estado por RPC** (`SECURITY DEFINER`, `search_path = ''`, actor = `auth.uid()`).
6. **Documentos inmutables**: recepciones, correcciones y sus líneas no se editan ni se borran; ninguna orden
   se borra.
7. **Migraciones aditivas**; de 3A solo se añaden valores de enum y un CHECK nuevo.

## 2. Tablas

### 2.1 `public.suppliers` — vendedor/tienda concreta

El proveedor es **la tienda o vendedor concreto**, no el marketplace. Ejemplo: proveedor `YHPUP`, tipo
`aliexpress`. Cada tienda de AliExpress es un proveedor distinto, para poder analizar después cuál funciona.

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | uuid PK | |
| `name` | text | not null, 1–120: nombre de la tienda/vendedor. **Único sin distinguir mayúsculas** (`lower(btrim(name))`) |
| `kind` | enum `supplier_kind` | origen opcional: `aliexpress`, `direct`, `marketplace`, `domestic`, `other` |
| `url` | text | opcional, ≤500, `http(s)://` (p. ej. la página de la tienda) |
| `contact` | text | opcional, ≤300 (persona, teléfono, correo o chat; ninguno obligatorio) |
| `notes` | text | opcional, ≤2000 (internas, solo admin) |
| `active` | boolean | default true |
| `created_by` | uuid | FK `profiles`, = `auth.uid()` |
| `created_at`, `updated_at` | timestamptz | |

`name` ya es el nombre de la tienda, por eso no hay un campo `store_name` aparte. Sin `DELETE` para nadie
del panel: un proveedor se desactiva. FK `RESTRICT` desde órdenes.

### 2.2 `public.purchase_orders` (sin importes)

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | uuid PK | |
| `folio` | text | único, generado en base: `OC-000001` (secuencia; nunca se reutiliza) |
| `supplier_id` | uuid | FK `suppliers` RESTRICT |
| `destination_location_id` | uuid | FK `locations` RESTRICT — a dónde llega la mercancía (hoy Poza Rica) |
| `currency` | char(3) | CHECK `^[A-Z]{3}$` (ISO 4217 normalizado). Las RPC de 3B aceptan solo `MXN` y `USD` |
| `external_reference` | text | opcional, ≤120 (p. ej. número de pedido de AliExpress) |
| `order_date` | date | fecha de pedido (dato de negocio, editable en borrador) |
| `status` | enum `purchase_order_status` | §3 |
| `notes` | text | opcional, ≤2000 (internas, solo admin) |
| `created_by`, `created_at` | | quién creó |
| `ordered_by`, `ordered_at` | | quién confirmó el pedido |
| `closed_by`, `closed_at`, `close_reason` | | cierre con remanente (motivo obligatorio) |
| `cancelled_by`, `cancelled_at`, `cancel_reason` | | cancelación (motivo obligatorio) |
| `updated_at` | timestamptz | |

- **Índice único `(supplier_id, lower(btrim(external_reference)))` sin excepciones**: la identidad del
  pedido externo es permanente. Cancelar una orden **no** libera su referencia. `NULL` permitido (sin límite).
- CHECK de coherencia: `ordered_by/at` presentes en `ordered`, `partially_received`, `received` y `closed`;
  `close_*` presentes si y solo si `closed`; `cancel_*` presentes si y solo si `cancelled`.

### 2.3 `public.purchase_order_items` (sin importes)

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | uuid PK | |
| `purchase_order_id` | uuid | FK RESTRICT |
| `variant_id` | uuid | FK `product_variants` RESTRICT — siempre una variante real (SKU) |
| `quantity_ordered` | integer | > 0, ≤ 100 000 |
| `quantity_received` | integer | default 0, CHECK `0 ≤ quantity_received ≤ quantity_ordered` |
| `created_at`, `updated_at` | | |

- **Único `(purchase_order_id, variant_id)`** (D7).
- **Fuente de verdad de lo recibido**: las líneas de recepción inmutables (§2.6) menos las líneas de
  corrección inmutables (§2.7). `quantity_received` es **solo un resumen/caché transaccional** para
  rendimiento y validación bajo bloqueo; nunca una fuente histórica independiente. Invariante:
  `quantity_received = Σ (available + damaged recibidos) − Σ (available + damaged corregidos)`.
  `admin_purchase_reconciliation()` detecta cualquier divergencia y **no la corrige**.
- Pendiente = `quantity_ordered − quantity_received` (calculado).

### 2.4 `private.purchase_order_item_costs` (costo privado)

| Columna | Tipo | Reglas |
|---|---|---|
| `purchase_order_item_id` | uuid PK | FK ON DELETE CASCADE (solo se quitan líneas en borrador) |
| `unit_cost_minor` | bigint | **not null, ≥ 0**, en unidades menores de la moneda de la orden |
| `updated_by`, `updated_at` | | |

- Esquema `private`: no expuesto por la Data API; sin grants a `anon`/`authenticated`.
- **Costo conocido = 0** (muestra, regalo, bonificación) es una fila con `0`. **Costo no capturado** = no hay
  fila. Son distintos: confirmar `draft → ordered` exige fila de costo en todas las líneas.
- Subtotal de línea = `quantity_ordered × unit_cost_minor`; total = suma de líneas. Siempre calculados en la
  base (RPC de admin); nunca se aceptan del navegador ni se almacenan.
- **Dinero**: entero en unidades menores, igual que el resto del sistema. En 3B solo se operan `MXN` y
  `USD`, ambas con dos decimales (centavos). Agregar otra moneda no cambia la estructura (solo la lista
  permitida en las RPC y la UI, y sus decimales si fueran distintos). Sin conversión ni tipo de cambio.

### 2.5 `public.purchase_receipts` (documento de recepción, inmutable)

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | uuid PK | |
| `folio` | text | único, generado: `RC-000001` |
| `purchase_order_id` | uuid | FK RESTRICT |
| `location_id` | uuid | FK RESTRICT (= destino de la orden, copiado) |
| `note` | text | opcional, ≤500 |
| `idempotency_key` | uuid | **único** |
| `request_fingerprint` | text | SHA-256 de los datos normalizados |
| `received_by` | uuid | FK `profiles`, = `auth.uid()` |
| `received_at` | timestamptz | `now()` (UTC) |

### 2.6 `public.purchase_receipt_items` (inmutables)

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | uuid PK | |
| `purchase_receipt_id` | uuid | FK RESTRICT |
| `purchase_order_item_id` | uuid | FK RESTRICT |
| `variant_id` | uuid | FK RESTRICT (copiado) |
| `quantity_available` | integer | ≥ 0 — llegaron en buen estado |
| `quantity_damaged` | integer | ≥ 0 — llegaron dañadas |
| `inventory_operation_id` | uuid | **único**, FK `inventory_operations` (§5) |

CHECK `quantity_available + quantity_damaged > 0`. Único `(purchase_receipt_id, purchase_order_item_id)`.
La cantidad recibida contra la orden es `quantity_available + quantity_damaged`.

### 2.7 Corrección de recepción (`purchase_receipt_corrections` + `_items`, inmutables)

Corrige **errores de captura** de una recepción; no es devolución a proveedor.

`purchase_receipt_corrections`: `id`, `folio` (`CR-000001`), `purchase_receipt_id` (FK), `reason` (not null,
3–500), `idempotency_key` (único), `request_fingerprint`, `created_by`, `created_at`.

`purchase_receipt_correction_items`: `id`, `correction_id`, `purchase_receipt_item_id` (FK a la línea
original), `variant_id`, `quantity_available ≥ 0`, `quantity_damaged ≥ 0` (suma > 0),
`inventory_operation_id` (único). Único `(correction_id, purchase_receipt_item_id)`.

Reglas:
- Solo admin; motivo obligatorio; idempotente (misma regla que recepciones).
- Por bucket: lo corregido no puede exceder **el neto aún no corregido de ese bucket** en la línea original
  (`recibido_available − corregido_available` y lo mismo para dañado). No convierte dañado en disponible
  ni al revés.
- Movimientos compensatorios negativos en el bucket correspondiente; si dejarían el balance negativo, se
  rechaza toda la corrección.
- Recalcula `quantity_received`, pendiente y estado (§3).
- La recepción original no se toca (ni `UPDATE` ni `DELETE`).

### 2.8 Cambios aditivos en 3A

- `inventory_movement_type` + `purchase_receipt`, `purchase_receipt_correction`.
- `inventory_reason` + `purchase_receipt`, `receipt_correction`.
  (En una migración propia: un valor de enum nuevo no puede usarse en la transacción que lo crea.)
- CHECK nuevo en `inventory_movements`: `purchase_receipt` → `delta > 0` y bucket `available`/`damaged`;
  `purchase_receipt_correction` → `delta < 0` y bucket `available`/`damaged`.
- La pantalla de movimientos de 3A muestra los tipos nuevos con su referencia (folio de recepción/orden).

## 3. Máquina de estados

```
draft ──confirmar──▶ ordered ──recibir parte──▶ partially_received ──recibir resto──▶ received
  │                    │  └─────────────recibir todo de una vez────────────────────▶ received
  │                    │                                │
  ├──cancelar (motivo)─┴──▶ cancelled                   └──cerrar (motivo)──▶ closed
  │                         (solo sin recepciones)
```

| Transición | Quién | Condiciones |
|---|---|---|
| (crear) → `draft` | admin | proveedor activo, destino activo, moneda MXN/USD |
| editar `draft` (encabezado, líneas, costos) | admin | solo en `draft` |
| `draft` → `ordered` | admin | ≥ 1 línea; todas con costo capturado; variantes activas y producto no archivado; proveedor activo |
| `ordered` → `partially_received` / `received` | recepción (admin/operation) | automática según cantidades |
| `partially_received` → `received` | recepción | automática al completar |
| `draft`/`ordered` → `cancelled` | admin | **sin ninguna recepción registrada**; motivo |
| `partially_received` → `closed` | admin | motivo; el remanente ya no se recibirá |
| `received`, `closed`, `cancelled` | — | finales en el flujo normal |

**Excepción de auditoría (corrección de recepción):** una corrección de admin recalcula el estado derivado
de las cantidades netas, aunque la orden estuviera en `received`: `received → partially_received`, o
`partially_received → ordered` si el neto queda en 0. No es una transición manual. Una orden `closed` sigue
`closed` tras una corrección (su remanente ya se dio por terminado); `cancelled` no tiene recepciones.
Una orden con recepciones, aunque estén totalmente corregidas, ya no se puede cancelar (hay historia).

## 4. Recepción (parcial o completa)

`purchase_receive(order_id, lines[{item_id, available, damaged}], idempotency_key, note)`:

1. Actor activo: admin, u operation con la ubicación destino asignada. Seller, inactivo, anónimo → `42501`.
2. Idempotencia (§7).
3. `SELECT … FOR UPDATE` de la orden → estado `ordered` o `partially_received`; si no, rechazo.
4. Re-comprobación de idempotencia (tras el bloqueo).
5. Líneas: no vacías, sin ítems repetidos, de esta orden, enteros ≥ 0 con `available + damaged > 0`.
6. `FOR UPDATE` de los ítems (orden por id); `quantity_received + available + damaged ≤ quantity_ordered`.
   **Si una línea excede, se rechaza toda la recepción** (`23514`), sin recortar (D4).
7. Cada variante debe tener **apertura en la ubicación destino** (§6); balances bloqueados por variante.
8. Inserta recepción (folio) y por línea: documento de inventario `purchase_receipt` con 1–2 movimientos
   positivos (sin movimientos de cero), suma a `available`/`damaged`, línea de recepción y
   `quantity_received += available + damaged`.
9. Estado: pendiente total 0 → `received`; si no → `partially_received`.
10. Devuelve folio, líneas (pedido/recibido/pendiente) y estado. Una sola transacción.

Ejemplos: pedido 10 → 6 → `partially_received`, pendiente 4; → 4 → `received`; → 5 con 4 pendientes →
rechazo. Pedido 10 → 8 buenas + 2 dañadas → recibido 10, balance `+8/+2`, pendiente 0, `received`.

La clasificación disponible/dañado **solo existe en el acto de recepción**. Después aplican las reglas de 3A
(ajustes y reclasificación solo admin). La UI muestra “Disponible recibido”, “Dañado recibido” (0 por
defecto, plegado) y “Total recibido”, para que el caso normal siga siendo rápido.

## 5. Vínculo con el ledger de 3A

Los documentos de inventario son por variante + ubicación, así que cada **línea** de recepción (o de
corrección) genera **un** documento de inventario con hasta dos movimientos:

| Objeto 3A | Recepción | Corrección |
|---|---|---|
| `inventory_operations.kind` / `reason` | `purchase_receipt` / `purchase_receipt` | `purchase_receipt_correction` / `receipt_correction` |
| `reference` | `RC-000012 · OC-000003` | `CR-000004 · RC-000012` |
| `note` | nota de la recepción | motivo de la corrección |
| `idempotency_key` | derivada: `md5(clave ‖ item)::uuid` | derivada igual |
| `inventory_movements` | `+available`, `+damaged` (solo los > 0) | `−available`, `−damaged` (solo los > 0) |

Cadena auditable: orden → línea de orden → línea de recepción (`inventory_operation_id`) → documento →
movimientos; corrección → línea de recepción original. La conciliación de 3A (balance = suma del ledger,
por bucket) sigue funcionando sin cambios.

## 6. Variantes “Sin contar”

No se recibe una variante sin apertura en la ubicación destino: `P0002` con el SKU y en la UI:

> Antes de recibir esta mercancía, registra el inventario inicial de esta variante en Poza Rica.

Producto nuevo sin piezas previas: apertura `0/0` y luego recepción. Si la variante se desactivó o el
producto se archivó después de pedirla (D8), se puede recibir **solo si ya tiene apertura**; nunca se crea
una apertura automática. La pantalla marca las líneas bloqueadas antes de confirmar.

## 7. Idempotencia

- La UI genera una clave por intento y la conserva en reintentos y dobles toques.
- Huella = SHA-256 de los datos normalizados (líneas ordenadas por id).
- Misma clave + mismo actor + misma huella → resultado original (`replayed: true`), sin efectos.
- Misma clave con otros datos u otro actor → `22023`.
- Comprobación antes y después del bloqueo de la orden (lección de 3A).
- Los documentos de inventario derivados usan claves deterministas: tampoco pueden duplicarse.

## 8. Concurrencia y conciliación

- Orden de bloqueo fijo en recepciones y correcciones: orden → ítems (por id) → balances (por variante).
- Pendiente 4, dos recepciones simultáneas de 3: la segunda espera el bloqueo de la orden, ve pendiente 1 y
  se rechaza. El CHECK `quantity_received ≤ quantity_ordered` es la última barrera; los `CHECK ≥ 0` de los
  balances, la última barrera de las correcciones.
- `admin_purchase_reconciliation()` (solo admin, lectura, no corrige) reporta: caché ≠ recepciones −
  correcciones; documento de inventario cuyos movimientos no coinciden por bucket con su línea; estado de
  la orden que no corresponde a sus cantidades netas.

## 9. Privacidad de costos

| Dónde | Costos |
|---|---|
| `private.purchase_order_item_costs` | Solo RPC `SECURITY DEFINER` de admin. Sin grants a `anon`/`authenticated` |
| `admin_purchase_orders` / `admin_purchase_order_detail` | Solo admin: costo unitario, subtotales y total calculados |
| Tablas `public.purchase_*`, `suppliers` | **Sin importes.** `SELECT` solo admin (RLS) |
| RPC de recepción | Solo campos operativos (§11). Nunca costo, subtotal, total, moneda ni notas internas |
| Web pública / `anon` | Sin grants a tablas de compras ni a las RPC |

## 10. Borrados e inmutabilidad

| Objeto | Regla |
|---|---|
| Proveedor | Sin `DELETE`; desactivar. FK RESTRICT desde órdenes |
| Orden (incluso `draft`) | Nunca se borra; se cancela con motivo (D9). Folios nunca se reutilizan |
| Línea de orden | Solo se quita en `draft` (RPC de admin) |
| Recepciones, correcciones y sus líneas | Inmutables: trigger rechaza `UPDATE` siempre, e `INSERT`/`DELETE` de `anon`/`authenticated` |
| Órdenes, líneas | Trigger rechaza escrituras de `anon`/`authenticated`; solo RPC |
| Variante con líneas de compra | FK RESTRICT; se desactiva |

Limpieza de pruebas: clave de servidor, IDs exactos, salvaguarda de datos reales (3A §11).

## 11. RPC

**Admin** (`private.is_admin()`):

| RPC | Función |
|---|---|
| `admin_purchase_order_create(supplier, destination, currency, order_date, external_reference, notes)` | Crea borrador con folio |
| `admin_purchase_order_update(order, …mismos campos)` | Solo `draft` |
| `admin_purchase_order_add_item(order, variant, quantity, unit_cost_minor?)` | Solo `draft`; SKU repetido → rechazo (D7) |
| `admin_purchase_order_update_item(item, quantity, unit_cost_minor?)` | Solo `draft`; `null` = costo no capturado |
| `admin_purchase_order_remove_item(item)` | Solo `draft` |
| `admin_purchase_order_confirm(order)` | `draft` → `ordered` |
| `admin_purchase_order_cancel(order, reason)` | Sin recepciones |
| `admin_purchase_order_close(order, reason)` | `partially_received` → `closed` |
| `admin_purchase_orders(status?, supplier?, search?)` | Lista con artículos, unidades, moneda, subtotal, recibido/pendiente |
| `admin_purchase_order_detail(order)` | Encabezado, líneas con costo y subtotal, recepciones y correcciones |
| `purchase_receipt_correct(receipt, lines[{receipt_item, available, damaged}], reason, idempotency_key)` | §2.7 |
| `admin_purchase_reconciliation()` | §8 |

Proveedores: escritura directa por RLS solo admin (`INSERT`/`UPDATE`, sin `DELETE`).

**Recepción** (admin u operation activos con la ubicación destino):

| RPC | Devuelve |
|---|---|
| `receiving_orders(location)` | Órdenes `ordered`/`partially_received`: id, folio, estado, fecha, **proveedor (nombre y tipo) y referencia externa** (D5), líneas, unidades pedidas/recibidas/pendientes |
| `receiving_order_lines(order)` | Por línea: item, producto, imagen principal, acabado/talla, SKU, pedido, recibido, pendiente, ¿variante contada en destino? |
| `purchase_receive(order, lines, idempotency_key, note)` | §4 |
| `receipt_history(location, order?, limit)` | Folio, orden, proveedor, referencia, fecha, quién recibió, ubicación, SKU/producto, disponible/dañado recibido y corregido |

Ninguna devuelve costo, subtotal, total, moneda, notas internas de la orden ni datos del proveedor distintos
de nombre y tipo.

## 12. RLS y grants

| Tabla | anon | seller | operation | admin |
|---|---|---|---|---|
| `suppliers` | — | — | — | SELECT, INSERT, UPDATE |
| `purchase_orders`, `purchase_order_items` | — | — | — (solo RPC) | SELECT (escritura solo RPC) |
| recepciones, correcciones y sus líneas | — | — | — (solo RPC) | SELECT |
| `private.purchase_order_item_costs` | — | — | — | — (solo RPC admin) |
| Inventario 3A | sin cambios | sin cambios | sin cambios | sin cambios |

`EXECUTE`: revocado a `public`/`anon`, concedido a `authenticated`; cada RPC valida rol, estado activo y
ubicación. Permisos de UI existentes: `purchases.manage` (admin), `receipts.confirm` (admin, operación).
Seller sin cambios.

## 13. Pantallas

- `/panel/proveedores` (admin): lista, búsqueda, crear, editar, activar/desactivar, compras del proveedor.
- `/panel/compras` (admin): filtros por estado y proveedor, búsqueda por folio/referencia, tarjetas en
  móvil. `/panel/compras/nueva`, `/panel/compras/[id]`: líneas por SKU con cantidad y costo, totales,
  confirmar, cancelar, cerrar, recepciones y corrección de recepción.
- `/panel/recepciones` (admin, operation): órdenes con pendiente; `/panel/recepciones/[id]`: por línea foto,
  producto, SKU, pedido, recibido, pendiente, “Disponible recibido”, “Dañado recibido”, “Total”;
  confirmación (“Vas a ingresar al inventario de Poza Rica: 11 piezas en total.”).
- `/panel/recepciones/historial`: recepciones de la ubicación, sin costos.
- Fechas en `America/Mexico_City`; la base guarda UTC.

## 14. Pruebas

`tests/rls/purchasing.test.mjs` (Supabase directo): las 35 pruebas mínimas + las 15 adicionales del Gate 1
(8/2 recibidas, operation sin reclasificación posterior, correcciones por bucket, límites, estados, recepción
original intacta, conciliación con correcciones, referencia externa única tras cancelar) + idempotencia con
datos distintos, líneas repetidas/ajenas, órdenes cerradas, reintentos simultáneos.

`tests/e2e/purchasing-panel.test.mjs`: lo que recibe cada rol en las pantallas (operation sin costos en
HTML/RSC), Server Actions directas, web pública sin costos.

Fixtures `.test` propios con limpieza por IDs exactos y salvaguarda de datos reales (incluye proveedores,
órdenes, recepciones y correcciones). Siguen pasando `test:rls`, `test:panel` y ambas conciliaciones.

## 15. Decisiones (aprobadas)

| # | Decisión |
|---|---|
| D1 | Costos en tabla separada `private.purchase_order_item_costs`, no como columna de una tabla pública |
| D2 | Moneda: `char(3)` ISO normalizado en base; las RPC/UI de 3B aceptan solo MXN y USD (dos decimales); sin conversión |
| D3 | Una ubicación destino por orden; la recepción va siempre a esa ubicación |
| D4 | Si una línea excede lo pendiente, se rechaza toda la recepción |
| D5 | Operation ve nombre/tipo del proveedor y referencia externa (solo vía RPC sanitizada) |
| D6 | Costo 0 válido; costo no capturado ≠ 0; confirmar exige costo en todas las líneas |
| D7 | Un SKU por orden; agregar uno repetido se rechaza con mensaje (“ya está en la orden; edita esa línea”) |
| D8 | Variante desactivada/archivada tras el pedido: se recibe solo si ya tiene apertura; nunca apertura automática |
| D9 | Ninguna orden se borra; los borradores se cancelan con motivo; folios no se reutilizan |
| D10 | Disponible y dañado por línea en el acto de recepción (operation y admin); después, reglas de 3A |
| D11 | Folios con secuencias globales: `OC-000001` (orden), `RC-000001` (recepción), `CR-000001` (corrección) |
| D12 | Referencia externa única por proveedor de forma permanente, incluso con órdenes canceladas |
| D13 | Corrección de recepción mínima en 3B (solo admin, por bucket, compensatoria, inmutable) |

## 16. Notas de implementación

- Migraciones aplicadas: `20261005120000_purchasing_enums.sql` y `20261005120100_purchasing.sql`
  (dry-run revisado: solo objetos nuevos, 4 valores de enum y 1 CHECK nuevo en `inventory_movements`).
- **Funciones nuevas: 26 en total** (todas en la migración 2; la 1 no crea funciones):
  - **16 RPC expuestas** (`public`, `SECURITY DEFINER`, `EXECUTE` solo `authenticated`; revocado a `anon`/`public`):
    - Admin (11): `admin_purchase_order_create`, `_update`, `_add_item`, `_update_item`, `_remove_item`,
      `_confirm`, `_cancel`, `_close`, `admin_purchase_orders`, `admin_purchase_order_detail`,
      `admin_purchase_reconciliation` (conciliación).
    - Corrección (1, solo admin): `purchase_receipt_correct`.
    - Recepción, admin u operation con la ubicación (4): `receiving_orders`, `receiving_order_lines`,
      `purchase_receive`, `receipt_history`.
  - **10 internas** (`private`, sin `EXECUTE` para `anon`/`authenticated`): `can_receive`,
    `purchase_check_header`, `purchase_check_variant`, `purchase_receipt_replay`, `purchase_correction_replay`
    (`SECURITY DEFINER`); `purchase_check_cost`, `purchase_qty`, `purchase_normalize_lines` (validación);
    `purchase_guard_write`, `suppliers_before_write` (triggers).
- `purchase_receipts` y `purchase_receipt_corrections` guardan además `result` (jsonb, sin importes): la
  respuesta original que se devuelve a un reintento con la misma clave.
- Los folios salen de secuencias: un intento rechazado puede consumir un número (huecos posibles); nunca se
  reutilizan.
- Pruebas: `tests/rls/purchasing.test.mjs` (55) y `tests/e2e/purchasing-panel.test.mjs` (14).

## 17. Compatibilidad con 3A y con el deploy (`8de4c05`)

- Migración 1: valores de enum nuevos. Migración 2: CHECK nuevo en `inventory_movements` (no hay filas con
  los tipos nuevos), proveedores, compras, recepciones, correcciones, costos privados, triggers, RLS y RPC.
  Ambas aditivas, con `db push --dry-run` e inspección antes de aplicar.
- El código desplegado no usa nada de esto. Si en el futuro hubiera movimientos de compra antes de desplegar
  la nueva UI, la pantalla de movimientos de 3A mostraría el tipo sin etiqueta, sin fallar.
