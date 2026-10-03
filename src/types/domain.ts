/**
 * Modelo de dominio de MÓR Commerce.
 *
 * Contratos compartidos entre la UI y la futura capa de datos (Supabase,
 * Fase 2). Documentación completa en docs/DATA-MODEL.md.
 *
 * Convenciones:
 * - Identificadores: string (UUID en base de datos).
 * - Dinero: enteros en centavos MXN (`*Cents`). Nunca number decimal.
 * - Fechas: ISO 8601 en UTC (`*At`). Se muestran en America/Mexico_City.
 * - Nada de lo definido aquí implica que la operación ya exista.
 */

export type ID = string;
// Nota: la base (Supabase) usa valores técnicos en inglés; la conversión vive
// en src/lib/supabase/mappers.ts. Contrato de base: src/types/database.types.ts.
export type ISODateTime = string;
/** Importe en centavos MXN (entero). */
export type Cents = number;

// ---------------------------------------------------------------------------
// Usuarios, roles y ubicaciones
// ---------------------------------------------------------------------------

export type Role = "admin" | "operacion" | "vendedor";
export type UserStatus = "invitado" | "activo" | "inactivo";

export interface UserProfile {
  id: ID; // = auth.users.id
  name: string;
  email: string | null;
  role: Role;
  status: UserStatus;
  /** Ubicaciones donde puede operar. El admin opera en todas. */
  locationIds: ID[];
  createdAt: ISODateTime;
}

/** Una ubicación NO es necesariamente una tienda física. */
export type LocationType = "bodega" | "custodia" | "vendedor" | "tienda";
export type LocationStatus = "activa" | "inactiva" | "planeada";

export interface Location {
  id: ID;
  code: string; // ej. "PZR"
  name: string; // ej. "Poza Rica"
  type: LocationType | null; // null = por definir
  status: LocationStatus;
  /** Responsable de la custodia, si aplica. */
  custodianUserId: ID | null;
}

// ---------------------------------------------------------------------------
// Catálogo
// ---------------------------------------------------------------------------

export interface Category {
  id: ID;
  slug: string;
  name: string;
  description: string | null;
  sortOrder: number;
}

export interface Collection {
  id: ID;
  slug: string;
  name: string;
  description: string | null;
  published: boolean;
}

export type ProductStatus = "borrador" | "activo" | "archivado";

export interface Product {
  id: ID;
  name: string;
  slug: string;
  description: string | null;
  categoryId: ID;
  collectionId: ID | null;
  status: ProductStatus;
  /** Visible en la web pública (requiere datos mínimos completos). */
  published: boolean;
  /** Atributos comerciales. `null` = pendiente de documentar; nunca inventar. */
  material: string | null;
  /** Acabado confirmado (campo "Acabado" de la ficha aprobada). */
  finish: string | null;
  measurements: string | null;
  careNotes: string | null;
  /** Unidad de inventario (ej. aretes se venden por "par"). */
  unit: "pieza" | "par" | "juego";
  isDemo?: boolean;
}

export interface ProductVariant {
  id: ID;
  productId: ID;
  /** SKU único por variante vendible. Formato: MOR-A001-G-T7 */
  sku: string;
  finish: string | null; // acabado / color
  size: string | null; // talla
  /** Precio de venta. `null` = precio por confirmar (no vendible). */
  priceCents: Cents | null;
  /** Stock mínimo por defecto; puede sobrescribirse por ubicación. */
  minStock: number;
  active: boolean;
}

export interface ProductImage {
  id: ID;
  productId: ID;
  variantId: ID | null;
  storagePath: string; // Supabase Storage (bucket público de producto)
  alt: string;
  sortOrder: number;
  isPrimary: boolean;
}

// ---------------------------------------------------------------------------
// Proveedores y compras  (datos privados: solo administración)
// ---------------------------------------------------------------------------

export interface Supplier {
  id: ID;
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  url: string | null;
  country: string | null;
  notes: string | null;
  active: boolean;
}

export interface SupplierProduct {
  id: ID;
  supplierId: ID;
  productId: ID;
  variantId: ID | null;
  supplierSku: string | null;
  supplierUrl: string | null;
}

export type PurchaseStatus =
  | "borrador"
  | "ordenada"
  | "recibida_parcial"
  | "recibida"
  | "cancelada";

export interface Purchase {
  id: ID;
  folio: string;
  supplierId: ID;
  status: PurchaseStatus;
  /** Moneda original y tipo de cambio registrado (compras internacionales). */
  currency: string; // ISO 4217, ej. "USD"
  exchangeRate: number | null; // MXN por unidad de moneda original
  /** Gastos atribuibles (envío, importación, comisiones) en MXN. */
  extraCostsCents: Cents;
  destinationLocationId: ID;
  orderedAt: ISODateTime | null;
  createdBy: ID;
  createdAt: ISODateTime;
}

export interface PurchaseLine {
  id: ID;
  purchaseId: ID;
  variantId: ID;
  quantity: number;
  unitCostOriginal: number; // en moneda original
  unitCostCents: Cents; // convertido a MXN
  /** Parte de los gastos comunes asignada a esta línea (reparto guardado). */
  allocatedExtraCents: Cents;
}

export interface PurchaseReceipt {
  id: ID;
  purchaseId: ID;
  locationId: ID;
  receivedBy: ID;
  receivedAt: ISODateTime;
  /** Clave de idempotencia: repetir la confirmación no duplica la entrada. */
  idempotencyKey: string;
  notes: string | null;
}

export interface PurchaseReceiptLine {
  id: ID;
  receiptId: ID;
  purchaseLineId: ID;
  quantityReceived: number;
  quantityDamaged: number;
}

// ---------------------------------------------------------------------------
// Inventario
// ---------------------------------------------------------------------------

/** Saldo por variante y ubicación. Solo se modifica mediante movimientos. */
export interface InventoryBalance {
  variantId: ID;
  locationId: ID;
  /** Existencia vendible física. */
  onHand: number;
  /** Comprometida por reservas activas. Disponible = onHand − reserved. */
  reserved: number;
  /** Despachada hacia esta ubicación y aún no recibida. */
  inTransit: number;
  /** No vendible (dañada). */
  damaged: number;
  minStock: number | null;
}

export type MovementType =
  | "apertura"
  | "recepcion_compra"
  | "venta"
  | "devolucion"
  | "transferencia_salida"
  | "transferencia_entrada"
  | "ajuste"
  | "dano";

export interface InventoryMovement {
  id: ID;
  variantId: ID;
  locationId: ID;
  type: MovementType;
  /** Positivo entra, negativo sale. */
  quantity: number;
  bucket: "disponible" | "transito" | "danado";
  /** Costo unitario vigente (costo promedio ponderado). Privado. */
  unitCostCents: Cents | null;
  /** Documento origen: venta, compra, transferencia, ajuste… */
  referenceType: "purchase_receipt" | "sale" | "return" | "transfer" | "adjustment" | "opening";
  referenceId: ID;
  reason: string | null;
  createdBy: ID;
  createdAt: ISODateTime;
}

// ---------------------------------------------------------------------------
// Ventas
// ---------------------------------------------------------------------------

export type PaymentMethod = "efectivo" | "transferencia" | "terminal" | "link";
export type SaleStatus = "borrador" | "confirmada" | "cancelada" | "devuelta_parcial" | "devuelta";
export type SaleChannel = "pos" | "whatsapp" | "web";

export interface Sale {
  id: ID;
  folio: string;
  sellerId: ID;
  locationId: ID;
  channel: SaleChannel;
  status: SaleStatus;
  customerId: ID | null;
  subtotalCents: Cents;
  discountCents: Cents;
  totalCents: Cents;
  idempotencyKey: string;
  confirmedAt: ISODateTime | null;
  createdAt: ISODateTime;
}

export interface SaleLine {
  id: ID;
  saleId: ID;
  variantId: ID;
  quantity: number;
  unitPriceCents: Cents;
  discountCents: Cents;
  /** Costo al confirmar (histórico; privado, solo admin). */
  unitCostCents: Cents | null;
}

export interface SalePayment {
  id: ID;
  saleId: ID;
  method: PaymentMethod;
  amountCents: Cents;
  status: "pendiente" | "confirmado" | "reembolsado";
  reference: string | null;
  confirmedAt: ISODateTime | null;
}

// ---------------------------------------------------------------------------
// Transferencias
// ---------------------------------------------------------------------------

export type TransferStatus =
  | "borrador"
  | "en_transito"
  | "recibida_parcial"
  | "recibida"
  | "cancelada";

export interface Transfer {
  id: ID;
  folio: string;
  originLocationId: ID;
  destinationLocationId: ID;
  status: TransferStatus;
  createdBy: ID;
  dispatchedBy: ID | null;
  dispatchedAt: ISODateTime | null;
  createdAt: ISODateTime;
}

export interface TransferLine {
  id: ID;
  transferId: ID;
  variantId: ID;
  quantitySent: number;
  quantityReceived: number;
  quantityDamaged: number;
}

export interface TransferReceipt {
  id: ID;
  transferId: ID;
  receivedBy: ID;
  receivedAt: ISODateTime;
  idempotencyKey: string;
}

export interface TransferDiscrepancy {
  id: ID;
  transferId: ID;
  variantId: ID;
  kind: "faltante" | "danado" | "sobrante";
  quantity: number;
  status: "abierta" | "resuelta";
  resolution: string | null;
  resolvedBy: ID | null;
  resolvedAt: ISODateTime | null;
}

// ---------------------------------------------------------------------------
// Auditoría
// ---------------------------------------------------------------------------

export interface AuditEvent {
  id: ID;
  actorId: ID;
  action: string;
  entityType: string;
  entityId: ID;
  payload: Record<string, unknown> | null;
  createdAt: ISODateTime;
}
