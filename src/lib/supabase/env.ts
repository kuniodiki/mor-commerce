/**
 * Variables PÚBLICAS de Supabase (seguras para el navegador; la seguridad
 * real la aplican RLS y grants en la base). Las claves secretas viven solo en
 * src/lib/supabase/admin.ts (server-only).
 */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export function assertSupabaseEnv(): void {
  if (!isSupabaseConfigured) {
    throw new Error(
      "Supabase no está configurado: define NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en .env.local",
    );
  }
}

/** Bucket público de fotografías de catálogo (ver migración de Storage). */
export const PRODUCT_IMAGES_BUCKET = "product-images";

/** URL pública de una fotografía del bucket de catálogo. */
export function productImageUrl(storagePath: string): string {
  return `${supabaseUrl}/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/${storagePath
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}
