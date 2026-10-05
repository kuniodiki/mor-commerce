"use server";
/**
 * Server Actions del CRUD de catálogo (admin y operation).
 *
 * Capas de seguridad:
 *  1. assertCatalogManager(): sesión válida + perfil admin u operation activo.
 *     Borrar productos y variantes: solo admin (assertAdmin).
 *  2. Escrituras con la sesión del usuario → RLS (private.can_manage_catalog()).
 *  3. Restricciones de base: SKU único, precio > 0, reglas de publicación.
 * El proxy NO cubre Server Actions: por eso cada acción verifica por sí misma.
 */
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAdmin, assertCatalogManager } from "@/lib/auth/session";
import { PRODUCT_IMAGES_BUCKET } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import {
  CODE_PATTERN,
  SLUG_PATTERN,
  ValidationError,
  dbErrorMessage,
  optionalText,
  parsePriceToCents,
  parseSku,
  parseStatus,
  parseUnit,
  requiredText,
  slugify,
} from "./parse";

export interface ActionResult {
  ok: boolean;
  message: string | null;
  /** Cambia en cada respuesta para que la UI muestre el mensaje aunque se repita. */
  at?: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

function id(value: FormDataEntryValue | null, label = "Identificador"): string {
  const v = String(value ?? "");
  if (!UUID.test(v)) throw new ValidationError(`${label} inválido.`);
  return v;
}

function done(message: string): ActionResult {
  return { ok: true, message, at: Date.now() };
}

function failed(message: string): ActionResult {
  return { ok: false, message, at: Date.now() };
}

/**
 * Ejecuta una acción de catálogo con manejo uniforme de errores.
 * Por defecto: admin u operation. `adminOnly`: solo admin (borrados).
 */
async function catalogAction(fn: () => Promise<string>, options?: { adminOnly?: boolean }): Promise<ActionResult> {
  try {
    if (options?.adminOnly) await assertAdmin();
    else await assertCatalogManager();
    return done(await fn());
  } catch (error) {
    if (error instanceof ValidationError) return failed(error.message);
    if (error instanceof Error && error.message === "No autorizado") return failed("No tienes permiso para esta operación.");
    if (isDbError(error)) return failed(dbErrorMessage(error));
    console.error("[catálogo admin]", error);
    return failed("No se pudo completar la operación. Intenta de nuevo.");
  }
}

class DbError extends Error {
  constructor(public code: string | undefined, message: string) {
    super(message);
  }
}
function isDbError(e: unknown): e is DbError {
  return e instanceof DbError;
}
function check(error: { code?: string; message: string } | null) {
  if (error) throw new DbError(error.code, error.message);
}

function revalidateCatalog(productId?: string) {
  revalidatePath("/panel", "layout");
  if (productId) revalidatePath(`/panel/productos/${productId}`);
  revalidatePath("/", "layout"); // web pública (ISR)
}

function productFields(formData: FormData) {
  const name = requiredText(formData.get("name"), "El nombre");
  const slug = (optionalText(formData.get("slug"), 120) ?? slugify(name)).toLowerCase();
  if (!SLUG_PATTERN.test(slug)) throw new ValidationError("Slug inválido: minúsculas, números y guiones.");
  const code = optionalText(formData.get("code"), 12)?.toUpperCase() ?? null;
  if (code && !CODE_PATTERN.test(code)) throw new ValidationError("Código inválido: 2–12 mayúsculas o números (ej. A001).");
  const collection = optionalText(formData.get("collection_id"));
  return {
    name,
    slug,
    code,
    category_id: id(formData.get("category_id"), "Categoría"),
    collection_id: collection ? id(collection, "Colección") : null,
    description: optionalText(formData.get("description")),
    material: optionalText(formData.get("material"), 300),
    finish: optionalText(formData.get("finish"), 300),
    measurements: optionalText(formData.get("measurements"), 300),
    care_notes: optionalText(formData.get("care_notes")),
    unit: parseUnit(formData.get("unit")),
  };
}

// -----------------------------------------------------------------------------
// Productos
// -----------------------------------------------------------------------------

/** Crea SIEMPRE un borrador sin publicar. */
export async function createProduct(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  let newId: string | null = null;
  const result = await catalogAction(async () => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("products")
      .insert({ ...productFields(formData), status: "draft", published: false })
      .select("id")
      .single();
    check(error);
    newId = data!.id;
    revalidateCatalog();
    return "Borrador creado.";
  });
  if (result.ok && newId) redirect(`/panel/productos/${newId}`);
  return result;
}

export async function updateProduct(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return catalogAction(async () => {
    const productId = id(formData.get("product_id"));
    const supabase = await createClient();
    const { error } = await supabase.from("products").update(productFields(formData)).eq("id", productId);
    check(error);
    revalidateCatalog(productId);
    return "Producto guardado.";
  });
}

export async function setProductStatus(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return catalogAction(async () => {
    const productId = id(formData.get("product_id"));
    const status = parseStatus(formData.get("status"));
    const supabase = await createClient();
    const { data: current } = await supabase.from("products").select("published").eq("id", productId).single();
    if (current?.published && status !== "active") {
      throw new ValidationError("Despublica el producto antes de cambiarlo a borrador o archivado.");
    }
    const { error } = await supabase.from("products").update({ status }).eq("id", productId);
    check(error);
    revalidateCatalog(productId);
    return status === "active" ? "Producto activado." : status === "archived" ? "Producto archivado." : "Producto en borrador.";
  });
}

export async function setProductPublished(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return catalogAction(async () => {
    const productId = id(formData.get("product_id"));
    const published = formData.get("published") === "true";
    const supabase = await createClient();
    // La base exige: activo + variante activa con precio + imagen principal.
    const { error } = await supabase.from("products").update({ published }).eq("id", productId);
    check(error);
    revalidateCatalog(productId);
    return published ? "Producto publicado en la web." : "Producto retirado de la web.";
  });
}

/** Solo borradores (RLS lo exige). Borra también sus fotografías del bucket. */
export async function deleteDraftProduct(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  let deleted = false;
  const result = await catalogAction(async () => {
    const productId = id(formData.get("product_id"));
    const supabase = await createClient();
    const { data: product } = await supabase.from("products").select("status").eq("id", productId).single();
    if (product?.status !== "draft") throw new ValidationError("Solo se eliminan borradores. Archiva el producto en su lugar.");
    const { data: images } = await supabase.from("product_images").select("storage_path").eq("product_id", productId);
    const { error, count } = await supabase.from("products").delete({ count: "exact" }).eq("id", productId);
    check(error);
    if (!count) throw new ValidationError("No se pudo eliminar el borrador.");
    if (images?.length) await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove(images.map((i) => i.storage_path));
    deleted = true;
    revalidateCatalog();
    return "Borrador eliminado.";
  }, { adminOnly: true });
  if (deleted) redirect("/panel/productos");
  return result;
}

// -----------------------------------------------------------------------------
// Variantes
// -----------------------------------------------------------------------------

function variantFields(formData: FormData) {
  const minStock = Number(String(formData.get("min_stock") ?? "0") || "0");
  if (!Number.isInteger(minStock) || minStock < 0) throw new ValidationError("Stock mínimo inválido.");
  return {
    sku: parseSku(formData.get("sku")),
    finish: optionalText(formData.get("finish"), 120),
    size: optionalText(formData.get("size"), 40),
    price_cents: parsePriceToCents(formData.get("price")),
    min_stock: minStock,
    active: formData.get("active") !== "false",
  };
}

export async function createVariant(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return catalogAction(async () => {
    const productId = id(formData.get("product_id"));
    const supabase = await createClient();
    const { count } = await supabase.from("product_variants").select("id", { count: "exact", head: true }).eq("product_id", productId);
    const { error } = await supabase
      .from("product_variants")
      .insert({ ...variantFields(formData), product_id: productId, sort_order: count ?? 0 });
    check(error);
    revalidateCatalog(productId);
    return "Variante agregada.";
  });
}

export async function updateVariant(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return catalogAction(async () => {
    const productId = id(formData.get("product_id"));
    const variantId = id(formData.get("variant_id"));
    const supabase = await createClient();
    const { error } = await supabase.from("product_variants").update(variantFields(formData)).eq("id", variantId);
    check(error);
    revalidateCatalog(productId);
    return "Variante guardada.";
  });
}

export async function deleteVariant(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return catalogAction(async () => {
    const productId = id(formData.get("product_id"));
    const variantId = id(formData.get("variant_id"));
    const supabase = await createClient();
    const { error } = await supabase.from("product_variants").delete().eq("id", variantId);
    check(error);
    revalidateCatalog(productId);
    return "Variante eliminada.";
  }, { adminOnly: true });
}

// -----------------------------------------------------------------------------
// Fotografías
// -----------------------------------------------------------------------------

export async function uploadProductImage(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return catalogAction(async () => {
    const productId = id(formData.get("product_id"));
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) throw new ValidationError("Selecciona una fotografía.");
    const ext = IMAGE_TYPES[file.type];
    if (!ext) throw new ValidationError("Formato no permitido. Usa JPG, PNG, WebP o AVIF.");
    if (file.size > MAX_IMAGE_BYTES) throw new ValidationError("La fotografía supera 8 MB.");

    const supabase = await createClient();
    const path = `${productId}/${randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) throw new ValidationError("No se pudo subir la fotografía (permiso o formato).");

    const { data: existing } = await supabase.from("product_images").select("id, is_primary").eq("product_id", productId);
    const { error } = await supabase.from("product_images").insert({
      product_id: productId,
      storage_path: path,
      alt: optionalText(formData.get("alt"), 200) ?? "",
      sort_order: existing?.length ?? 0,
      is_primary: !existing?.some((i) => i.is_primary),
    });
    if (error) {
      await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([path]); // no dejar archivos huérfanos
      check(error);
    }
    revalidateCatalog(productId);
    return "Fotografía agregada.";
  });
}

export async function updateImageAlt(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return catalogAction(async () => {
    const productId = id(formData.get("product_id"));
    const imageId = id(formData.get("image_id"));
    const supabase = await createClient();
    const { error } = await supabase
      .from("product_images")
      .update({ alt: optionalText(formData.get("alt"), 200) ?? "" })
      .eq("id", imageId);
    check(error);
    revalidateCatalog(productId);
    return "Texto alternativo guardado.";
  });
}

export async function setPrimaryImage(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return catalogAction(async () => {
    const productId = id(formData.get("product_id"));
    const imageId = id(formData.get("image_id"));
    const supabase = await createClient();
    const { error } = await supabase.rpc("catalog_set_primary_image", { p_image_id: imageId });
    check(error);
    revalidateCatalog(productId);
    return "Imagen principal actualizada.";
  });
}

export async function moveImage(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return catalogAction(async () => {
    const productId = id(formData.get("product_id"));
    const imageId = id(formData.get("image_id"));
    const direction = formData.get("direction") === "up" ? -1 : 1;
    const supabase = await createClient();
    const { data: images } = await supabase
      .from("product_images")
      .select("id")
      .eq("product_id", productId)
      .order("sort_order")
      .order("created_at");
    const ids = (images ?? []).map((i) => i.id);
    const from = ids.indexOf(imageId);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= ids.length) return "Sin cambios.";
    [ids[from], ids[to]] = [ids[to], ids[from]];
    const { error } = await supabase.rpc("catalog_reorder_product_images", { p_product_id: productId, p_image_ids: ids });
    check(error);
    revalidateCatalog(productId);
    return "Orden actualizado.";
  });
}

export async function deleteImage(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return catalogAction(async () => {
    const productId = id(formData.get("product_id"));
    const imageId = id(formData.get("image_id"));
    const supabase = await createClient();
    const { data: image } = await supabase.from("product_images").select("storage_path").eq("id", imageId).single();
    // Primero la fila: si el producto está publicado y es la principal, la base lo impide.
    const { error } = await supabase.from("product_images").delete().eq("id", imageId);
    check(error);
    if (image) await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([image.storage_path]);
    revalidateCatalog(productId);
    return "Fotografía eliminada.";
  });
}
