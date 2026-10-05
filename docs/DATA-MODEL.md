# MÓR Commerce — Modelo de datos

Contratos:
- Base de datos: `supabase/migrations/*.sql` (fuente de verdad del esquema).
- Tipos de base: [`src/types/database.types.ts`](../src/types/database.types.ts) (regenerar con `npm run db:types`).
- Tipos de dominio (UI): [`src/types/domain.ts`](../src/types/domain.ts); conversión en `src/lib/supabase/mappers.ts`.

Reglas de negocio: `docs/MOR-PLAN.md §6–7`. Seguridad por tabla: [`docs/SECURITY.md`](SECURITY.md).

## Implementado en Fase 2 (migraciones versionadas)

> Estado: aplicadas al proyecto Supabase de desarrollo (`supabase migration list --linked`: local = remoto, 11 migraciones).
> Tipos regenerados desde esa base (`npm run db:types:linked`).

| Migración | Contenido |
|---|---|
| `20261003120000_identity_and_locations.sql` | esquema `private`, enums `app_role`/`location_type`, `profiles`, `locations`, `user_locations`, funciones de autorización, trigger de alta de perfil, RPC `admin_update_profile` y `admin_set_user_locations` |
| `20261003120100_catalog.sql` | enums `product_status`/`product_unit`, `categories`, `collections`, `products`, `product_variants`, `product_images`, `private.variant_costs`, reglas de publicación, RPC de costos |
| `20261003120200_storage.sql` | buckets `product-images` (público) y `private-files` (privado) + políticas en `storage.objects` |
| `20261003120300_reference_data.sql` | categorías iniciales y ubicaciones Poza Rica / Puebla / Xalapa (datos reales, idempotente) |
| `20261003130000_catalog_admin_rpcs.sql` | RPC atómicas del editor: `admin_set_primary_image`, `admin_reorder_product_images` |
| `20261004120000_operation_catalog.sql` | `operation` gestiona catálogo: `private.can_manage_catalog()`, políticas de productos/variantes/imágenes/Storage, RPC `catalog_set_primary_image` y `catalog_reorder_product_images` |
| `20261004130000_inventory_ledger.sql` | **Fase 3A**: enums `inventory_bucket`/`inventory_movement_type`/`inventory_reason`, `inventory_operations`, `inventory_movements`, `inventory_balances`, triggers de inmutabilidad, RLS de solo lectura, RPC `inventory_open`, `inventory_adjust`, `inventory_reclassify`, `inventory_history`, `admin_inventory_reconciliation` |
| `20261004140000_inventory_idempotency_race.sql` | **Fase 3A**: corrige la respuesta de reintentos simultáneos con la misma clave (re-comprobación tras el conflicto/bloqueo) |
| `20261005120000_purchasing_enums.sql` | **Fase 3B**: valores `purchase_receipt`/`purchase_receipt_correction` (tipo de movimiento) y `purchase_receipt`/`receipt_correction` (motivo) |
| `20261005120100_purchasing.sql` | **Fase 3B**: proveedores, órdenes, líneas, costos privados, recepciones, correcciones, triggers, RLS y 26 funciones (16 RPC + 10 internas) |
| `20261003140000_user_admin.sql` | Gestión de usuarios: `admin_list_users`, `admin_update_user_access`, `admin_provision_invited_user`; endurece `admin_update_profile` y `admin_set_user_locations` (sin asignar `admin`, sin tocar admins ni a uno mismo, ubicaciones válidas) |

### Enums (valores técnicos en inglés; etiquetas en español en la UI)

| Enum | Valores | Dominio (UI) |
|---|---|---|
| `app_role` | `admin`, `operation`, `seller` | `admin`, `operacion`, `vendedor` |
| `location_type` | `warehouse`, `custody`, `seller`, `store` | `bodega`, `custodia`, `vendedor`, `tienda` |
| `product_status` | `draft`, `active`, `archived` | `borrador`, `activo`, `archivado` |
| `product_unit` | `piece`, `pair`, `set` | `pieza`, `par`, `juego` |

### Tablas

| Tabla | Columnas clave | Restricciones |
|---|---|---|
| `profiles` | `id` (= `auth.users.id`), `display_name`, `role`, `active`, timestamps | Sin contraseñas ni correos (viven en `auth.users`). Alta automática como `seller` inactivo; invitación → `admin_provision_invited_user` |
| `locations` | `id`, `code` (único, `PZR`…), `name`, `type` (null = por definir), `active` | No implica local físico |
| `user_locations` | `user_id`, `location_id`, `can_receive` | PK compuesta. Fuente de autorización por ubicación |
| `categories` | `id`, `slug` (único), `name`, `description`, `sort_order`, `active` | slug kebab-case |
| `collections` | `id`, `slug` (único), `name`, `description`, `published` | |
| `products` | `id`, `code` (segmento SKU, único), `name`, `slug` (único), `description`, `category_id`, `collection_id`, `status`, `published`, `published_at`, `material`, `finish`, `measurements`, `care_notes`, `unit` | `published ⇒ status = active`; publicar exige variante con precio + imagen principal |
| `product_variants` | `id`, `product_id`, `sku` (**UNIQUE**), `finish`, `size`, `price_cents`, `min_stock`, `active`, `sort_order` | `price_cents` null o > 0; formato de SKU |
| `product_images` | `id`, `product_id`, `variant_id`, `storage_path` (único), `alt`, `sort_order`, `is_primary` | una principal por producto |
| `private.variant_costs` | `variant_id`, `cost_cents`, `updated_at`, `updated_by` | Fuera de la Data API |

### Dinero

`bigint` en **centavos MXN** en PostgreSQL (`*_cents`), `number` entero en TypeScript (`Cents`), y los
formularios convierten pesos ↔ centavos en la frontera. `null` = “Precio por confirmar”. Nunca `float`, nunca `$0`.

### Fuera de Fase 2 (sin tablas todavía)

Ventas, pagos, transferencias, devoluciones, clientes y costo puesto: diseño abajo, implementación en Fases
3C–5. **Inventario (3A) y proveedores/compras/recepciones (3B): implementados** (ver secciones). La variante ya está preparada para
stock (`min_stock`) y para referencia de proveedor (tabla `supplier_products` futura con `variant_id`).

---

# Diseño completo (referencia para Fases 3–5)

## Convenciones

- PK `uuid`. Timestamps `timestamptz` en UTC; presentación en `America/Mexico_City`.
- Dinero: `bigint` en **centavos MXN** (`*_cents`). Divisa original + tipo de cambio cuando aplique.
- Nunca editar saldos directamente: todo cambio de stock = **movimiento**.
- Escrituras críticas solo mediante funciones en servidor (RPC) transaccionales e **idempotentes**.
- Borrado lógico (`status`) en lugar de `DELETE` para documentos operativos.
- Esquemas: `public` (catálogo publicable), `ops` (operación), `private` (costos/márgenes, solo admin).

## Usuarios y acceso

### `profiles`
| Campo | Tipo | Notas |
|---|---|---|
| id | uuid PK | = `auth.users.id` |
| name | text | |
| email | text | |
| role | enum `admin \| operacion \| vendedor` | El usuario no puede cambiar su propio rol |
| status | enum `invitado \| activo \| inactivo` | Inactivo revoca acceso, conserva historial |
| created_at | timestamptz | |

### `user_locations`
`user_id` → profiles, `location_id` → locations, `can_receive bool`. PK compuesta.
Define qué inventario y ventas puede ver/operar cada persona.

Acceso solo por invitación; sin registro público.

## Ubicaciones — `locations`
| Campo | Tipo | Notas |
|---|---|---|
| id | uuid PK | |
| code | text unique | `PZR`, `PUE`, `XAL` |
| name | text | Poza Rica, Puebla, Xalapa |
| type | enum `bodega \| custodia \| vendedor \| tienda` | **Por definir** para las tres iniciales |
| status | enum `activa \| inactiva \| planeada` | |
| custodian_user_id | uuid null | Responsable de la custodia |

Una ubicación no implica tienda física.

## Catálogo

### `categories`
id, slug unique, name, description, sort_order. Iniciales: Anillos, Aretes, Collares, Pulseras.

### `collections`
id, slug unique, name, description, published.

### `products`
| Campo | Tipo | Notas |
|---|---|---|
| id | uuid PK | |
| name, slug (unique) | text | |
| description | text null | |
| category_id | fk | |
| collection_id | fk null | |
| status | enum `borrador \| activo \| archivado` | |
| published | bool | Solo si cumple datos mínimos (ver abajo) |
| material, measurements, care_notes | text null | `null` = por documentar. Afirmaciones (316L, PVD, hipoalergénico, resistencia al agua) requieren documento de respaldo |
| unit | enum `pieza \| par \| juego` | Aretes por par = 1 unidad |

Publicación requiere: nombre, categoría, ≥1 variante con SKU y precio válido, imagen principal y datos comerciales mínimos.

### `product_variants`
| Campo | Tipo | Notas |
|---|---|---|
| id | uuid PK | |
| product_id | fk | |
| sku | text **unique** | `MOR-A001-G-T7` = prefijo-producto-acabado-talla |
| finish | text null | Acabado / color |
| size | text null | Talla |
| price_cents | bigint null | `null` = precio por confirmar → no vendible |
| min_stock | int | Default; sobrescribible por ubicación |
| active | bool | |

Cada variante vendible tiene SKU propio. “Anillo dorado” no es identificador.

### `product_images`
id, product_id, variant_id null, storage_path, alt, sort_order, is_primary. Bucket público solo para publicadas.

## Proveedores, compras y recepciones (implementado en Fase 3B)

Diseño completo, máquina de estados, idempotencia, concurrencia y conciliación: `docs/PURCHASING-3B-DESIGN.md`.

| Tabla | Contenido |
|---|---|
| `suppliers` | **Tienda/vendedor concreto** (p. ej. `YHPUP`); `kind` = origen (`aliexpress`, `direct`, `marketplace`, `domestic`, `other`). Nombre único sin mayúsculas. Se desactiva, no se borra |
| `purchase_orders` | Folio `OC-…`, proveedor, **una ubicación destino**, moneda ISO de 3 letras (3B opera MXN/USD), referencia externa, fecha de pedido, estado, auditoría (creó, confirmó, cerró/canceló con motivo). **Sin importes** |
| `purchase_order_items` | Una línea por SKU: `quantity_ordered`, `quantity_received` (**resumen/caché**, CHECK ≤ pedido). Sin importes |
| `private.purchase_order_item_costs` | Costo unitario de compra en unidades menores. Sin fila = no capturado; 0 = costo conocido en cero |
| `purchase_receipts` / `purchase_receipt_items` | Recepción (`RC-…`, idempotente, inmutable); por línea disponible y dañado recibidos + documento de inventario |
| `purchase_receipt_corrections` / `_items` | Corrección de captura (`CR-…`, solo admin, por bucket, inmutable) con documento de inventario compensatorio |

- Referencia externa **única por proveedor de forma permanente** (índice `purchase_orders_supplier_reference_key`,
  incluso con órdenes canceladas).
- Evidencia histórica de lo recibido: líneas de recepción − líneas de corrección. `quantity_received` debe
  coincidir; `admin_purchase_reconciliation()` reporta divergencias sin corregirlas.
- Estados: `draft → ordered → partially_received → received`; `partially_received → closed` (motivo);
  `draft/ordered` sin recepciones `→ cancelled` (motivo). Una corrección recalcula el estado derivado.
- Costo de compra ≠ costo puesto: el *landed cost* es Fase 3C.

### Diseño previo de costo (Fase 3C, pendiente)
Costo puesto en México = mercancía + gastos atribuibles (flete, impuestos, aranceles, comisiones), en MXN con
tipo de cambio registrado; reparto proporcional al valor de línea con ajuste de redondeo; costo promedio
ponderado móvil por variante (`private.variant_costs`). Transferencias conservan costo. Cada línea de venta
guarda el costo vigente. Sin costo → margen “pendiente”, nunca costo cero.

## Inventario (implementado en Fase 3A)

Diseño completo, RPC, idempotencia, concurrencia y conciliación: `docs/INVENTORY-3A-DESIGN.md`.

### `inventory_operations` (documento, uno por operación lógica)
id, kind (`opening | adjustment | reclassification`), variant_id, location_id, reason, note, reference,
**idempotency_key unique**, request_fingerprint (SHA-256 de los parámetros), result (cantidades), created_by,
created_at (UTC). Inmutable.

### `inventory_movements` (libro mayor inmutable)
id (identity), operation_id, variant_id, location_id, movement_type, bucket (`available | reserved |
in_transit | damaged`), delta (≠ 0), reason, idempotency_key, created_by, created_at. Sin `UPDATE` para nadie;
sin `INSERT`/`DELETE` para usuarios del panel. Una sola línea `opening` por variante/ubicación/bucket.

### `inventory_balances` (variante × ubicación)
| Campo | Notas |
|---|---|
| variant_id, location_id | PK compuesta. **La fila existe solo tras la apertura**: sin fila = “Sin contar” |
| available | Vendible. Fila con `available = 0` = “Agotado” |
| reserved, in_transit | Preparados para fases futuras (0 en 3A) |
| damaged | No vendible |
| on_hand | Generada: available + reserved + damaged (físico en la ubicación) |
| opening_operation_id, opened_by, opened_at | Documento de apertura |
| last_movement_id, updated_at | |

`CHECK ≥ 0` en cada bucket. Bloqueo de fila (`SELECT … FOR UPDATE`) en ajustes y reclasificaciones.
Saldo de cada bucket = suma de `delta` del ledger (`admin_inventory_reconciliation`). Una apertura 0/0 no
crea líneas: la demuestran el documento y la fila de balance.

Futuro (fuera de 3A): movimientos de recepción de compra, venta, devolución y transferencia se añadirán como
nuevos valores de `inventory_movement_type` (aditivo); el costo unitario irá en el esquema privado.

## Ventas

### `sales`
id, folio, seller_id, location_id, channel (`pos | whatsapp | web`), status
(`borrador | confirmada | cancelada | devuelta_parcial | devuelta`), customer_id null,
subtotal_cents, discount_cents, total_cents, **idempotency_key unique**, confirmed_at, created_at.

### `sale_lines`
id, sale_id, variant_id, quantity, unit_price_cents, discount_cents, unit_cost_cents (privado, histórico).

### `sale_payments`
id, sale_id, method (`efectivo | transferencia | terminal | link`), amount_cents,
status (`pendiente | confirmado | reembolsado`), reference, confirmed_at.
Método ≠ prueba de pago. No se capturan tarjetas.

Confirmar venta = una transacción: valida actor/permisos/ubicación/stock/precio en servidor,
bloquea saldos, crea venta+líneas+movimientos+saldos juntos. Reintento con misma clave no duplica.
Borrador no reserva ni descuenta (v1).

### Devoluciones / cancelaciones
`sale_returns` + `sale_return_lines` con referencia a la venta original, responsable, motivo.
No devolver más de lo vendido menos devoluciones previas. Restituir stock solo con retorno físico aceptado
(dañado → `damaged`). Reembolso en registro separado.

## Transferencias

### `transfers`
id, folio, origin_location_id, destination_location_id, status
(`borrador | en_transito | recibida_parcial | recibida | cancelada`), created_by, dispatched_by, dispatched_at, created_at.

### `transfer_lines`
id, transfer_id, variant_id, quantity_sent, quantity_received, quantity_damaged.

### `transfer_receipts`
id, transfer_id, received_by, received_at, **idempotency_key**.

### `transfer_discrepancies`
id, transfer_id, variant_id, kind (`faltante | danado | sobrante`), quantity, status (`abierta | resuelta`),
resolution, resolved_by, resolved_at.

Flujo: borrador (no mueve) → despacho (descuenta origen, suma tránsito) → recepción por cantidad real →
discrepancias abiertas hasta resolución auditada. Despachada no se borra: retorno o incidencia.

## Clientes (opcional)
`customers`: id, name, phone, email, notes, created_by. Acceso limitado a registros autorizados.

## Auditoría
`audit_events`: id, actor_id, action, entity_type, entity_id, payload jsonb, created_at.

## Permisos (matriz inicial)

Implementación UI: `src/lib/permissions.ts`. En Fase 2 se aplica con **RLS + RPC**, no con filtros visuales.

| Función | Administrador (Kunio) | Operación (Poza Rica) | Vendedor |
|---|---|---|---|
| Catálogo y precios | Gestionar | Consultar | Consultar activos |
| Inventario | Todas las ubicaciones | Poza Rica | Sus ubicaciones |
| Registrar ventas | Todas | Poza Rica | Sus ubicaciones |
| Consultar ventas | Todas | Poza Rica | Propias |
| Costos y margen | Sí | No (inicialmente) | No |
| Compras y ajustes | Sí | Recepciones autorizadas | No |
| Transferencias | Crear y despachar | Recibir autorizadas | Recibir las de su ubicación |
| Cancelar / devolver | Autorizar | Solicitar | Solicitar |
| Usuarios y permisos | Sí | No | No |

Notas:
- RLS filtra filas, no columnas: costos y márgenes viven en `private.*` con acceso solo admin;
  revisar también vistas, exportaciones y respuestas RPC.
- La web pública lee solo una proyección de productos publicados (sin costos, vendedores, clientes, tránsito ni ubicaciones).
- `service_role` nunca en el navegador. Funciones privilegiadas con `search_path` fijo y validación de actor.
- La matriz es editable por el administrador; dar permisos de admin a Operación no requiere cambiar el esquema.
