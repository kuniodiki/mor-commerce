# MÓR Commerce — Modelo de datos (futuro)

Contrato TypeScript: [`src/types/domain.ts`](../src/types/domain.ts).
Reglas de negocio: `docs/MOR-PLAN.md §6–7`. **Nada de esto está implementado en base de datos todavía** (Fase 2+).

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

## Proveedores y compras (privado: admin)

### `suppliers`
id, name, contact_name, email, phone, url, country, notes, active.

### `supplier_products`
id, supplier_id, product_id, variant_id null, supplier_sku, supplier_url.

### `purchases` (encabezado)
id, folio, supplier_id, status (`borrador | ordenada | recibida_parcial | recibida | cancelada`),
currency, exchange_rate, extra_costs_cents (envío/importación/comisiones), destination_location_id,
ordered_at, created_by, created_at.

### `purchase_lines`
id, purchase_id, variant_id, quantity, unit_cost_original, unit_cost_cents, allocated_extra_cents.
Reparto de gastos proporcional al valor de línea; se guarda y debe conciliar con el total (ajuste de redondeo).

### `purchase_receipts` / `purchase_receipt_lines`
Recepción total o parcial: receipt (purchase_id, location_id, received_by, received_at, **idempotency_key**, notes)
y líneas (purchase_line_id, quantity_received, quantity_damaged).
**Una orden no aumenta stock; solo la recepción confirmada.**

### Costo
Costo puesto en México = mercancía + gastos atribuibles. Costo promedio ponderado móvil por variante
(`private.variant_costs`). Transferencias conservan costo. Cada línea de venta guarda el costo vigente.
Sin costo → margen “pendiente”, nunca costo cero.

## Inventario

### `inventory_balances` (variante × ubicación)
| Campo | Notas |
|---|---|
| variant_id, location_id | PK compuesta |
| on_hand | Existencia vendible física |
| reserved | Reservas activas. **Disponible = on_hand − reserved** |
| in_transit | Despachado hacia esta ubicación, no recibido |
| damaged | No vendible |
| min_stock | null = usar el de la variante |

Restricción `CHECK` contra negativos. Bloqueo de fila (`SELECT … FOR UPDATE`) en operaciones.

### `inventory_movements` (libro mayor inmutable)
id, variant_id, location_id, type (`apertura | recepcion_compra | venta | devolucion | transferencia_salida |
transferencia_entrada | ajuste | dano`), quantity (+/−), bucket (`disponible | transito | danado`),
unit_cost_cents (privado), reference_type, reference_id, reason, created_by, created_at.
Los saldos deben poder reconstruirse desde los movimientos. Inventario inicial = movimientos `apertura` tras conteo físico.
Ajustes: solo admin y con motivo.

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
