import { ArrowDown, ArrowUp, Check, ExternalLink, Minus, Star, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  createVariant,
  deleteDraftProduct,
  deleteImage,
  deleteVariant,
  moveImage,
  setPrimaryImage,
  setProductPublished,
  setProductStatus,
  updateImageAlt,
  updateProduct,
  updateVariant,
  uploadProductImage,
} from "@/lib/catalog/admin-actions";
import { centsToInput } from "@/lib/catalog/parse";
import type { AdminProductDetail } from "@/lib/data/catalog-admin";
import { formatMoney } from "@/lib/format";
import { Surface } from "../ui";
import { ActionForm, Field, SubmitButton, inputClass } from "./action-form";
import { ProductForm } from "./product-form";

const statusLabel = { draft: "Borrador", active: "Activo", archived: "Archivado" } as const;

export function ProductStatusBadges({ status, published }: { status: keyof typeof statusLabel; published: boolean }) {
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      <Badge tone={status === "active" ? "success" : status === "archived" ? "neutral" : "warning"}>{statusLabel[status]}</Badge>
      {published ? <Badge tone="wine">Publicado</Badge> : <Badge tone="neutral">No publicado</Badge>}
    </span>
  );
}

export function ProductEditor({
  detail,
  categories,
  collections,
  canDelete,
}: {
  detail: AdminProductDetail;
  /** Borrar productos y variantes: solo admin (la base también lo exige). */
  canDelete: boolean;
  categories: { id: string; name: string; active: boolean }[];
  collections: { id: string; name: string }[];
}) {
  const { product, variants, images, readiness } = detail;
  const ids = { product_id: product.id };
  const canPublish = readiness.active && readiness.pricedVariant && readiness.primaryImage;

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_22rem] xl:items-start">
      <div className="min-w-0 space-y-6">
        <Surface title="Datos del producto">
          <ProductForm
            action={updateProduct}
            product={product}
            categories={categories}
            collections={collections}
            submitLabel="Guardar cambios"
          />
        </Surface>

        {/* Variantes */}
        <Surface title={`Variantes (${variants.length})`}>
          <p className="mb-4 text-xs text-ink/60">
            Cada variante vendible necesita SKU único (ej. MOR-{product.code ?? "A001"}-G-T7). Precio en MXN; vacío =
            “Precio por confirmar” (no vendible ni publicable).
          </p>
          <ul className="space-y-3">
            {variants.map((v) => (
              <li key={v.id} className="rounded-sm border border-ink/10 p-3">
                <ActionForm action={updateVariant} hidden={{ ...ids, variant_id: v.id }} inlineMessage>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                    <Field label="SKU" className="col-span-2">
                      <input name="sku" required defaultValue={v.sku} className={`${inputClass} font-mono uppercase`} />
                    </Field>
                    <Field label="Tono / acabado">
                      <input name="finish" defaultValue={v.finish ?? ""} className={inputClass} />
                    </Field>
                    <Field label="Talla">
                      <input name="size" defaultValue={v.size ?? ""} className={inputClass} />
                    </Field>
                    <Field label="Precio MXN">
                      <input name="price" inputMode="decimal" defaultValue={centsToInput(v.price_cents)} placeholder="Por confirmar" className={inputClass} />
                    </Field>
                    <Field label="Stock mín.">
                      <input name="min_stock" type="number" min={0} defaultValue={v.min_stock} className={inputClass} />
                    </Field>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <select name="active" defaultValue={String(v.active)} className={`${inputClass} h-9 w-auto`} aria-label="Estado de la variante">
                      <option value="true">Activa</option>
                      <option value="false">Inactiva</option>
                    </select>
                    <SubmitButton size="sm" variant="outline">
                      Guardar
                    </SubmitButton>
                    <span className="text-xs text-ink/50">{formatMoney(v.price_cents)}</span>
                  </div>
                </ActionForm>
                {canDelete ? (
                  <ActionForm action={deleteVariant} hidden={{ ...ids, variant_id: v.id }} inlineMessage className="mt-2">
                    <SubmitButton size="sm" variant="ghost" className="text-danger">
                      <Trash2 aria-hidden className="size-3.5" /> Eliminar variante
                    </SubmitButton>
                    <span className="ml-2 text-[0.6875rem] text-ink/50">Con inventario registrado no se borra: márcala inactiva.</span>
                  </ActionForm>
                ) : (
                  <p className="mt-2 text-[0.6875rem] text-ink/50">Para retirar una variante, márcala como inactiva.</p>
                )}
              </li>
            ))}
          </ul>

          <ActionForm action={createVariant} hidden={ids} className="mt-4 rounded-sm bg-ivory-soft p-3">
            <p className="mb-2 text-sm font-medium">Nueva variante</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
              <Field label="SKU *" className="col-span-2">
                <input name="sku" required placeholder={`MOR-${product.code ?? "A001"}-G-T7`} className={`${inputClass} font-mono uppercase`} />
              </Field>
              <Field label="Tono / acabado">
                <input name="finish" className={inputClass} />
              </Field>
              <Field label="Talla">
                <input name="size" className={inputClass} />
              </Field>
              <Field label="Precio MXN">
                <input name="price" inputMode="decimal" placeholder="Por confirmar" className={inputClass} />
              </Field>
              <Field label="Stock mín.">
                <input name="min_stock" type="number" min={0} defaultValue={0} className={inputClass} />
              </Field>
            </div>
            <SubmitButton size="sm" className="mt-3">
              Agregar variante
            </SubmitButton>
          </ActionForm>
        </Surface>

        {/* Fotografías */}
        <Surface title={`Fotografías (${images.length})`}>
          {images.length === 0 ? <p className="mb-4 text-sm text-ink/60">Sin fotografías. La primera que subas será la principal.</p> : null}
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {images.map((img, index) => (
              <li key={img.id} className="space-y-2">
                <div className="relative aspect-[4/5] overflow-hidden bg-ivory-soft">
                  <Image src={img.url} alt={img.alt || product.name} fill sizes="(min-width: 640px) 30vw, 45vw" className="object-cover" />
                  {img.is_primary ? (
                    <span className="absolute left-2 top-2">
                      <Badge tone="wine">Principal</Badge>
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-1">
                  {!img.is_primary ? (
                    <ActionForm action={setPrimaryImage} hidden={{ ...ids, image_id: img.id }} inlineMessage>
                      <SubmitButton size="sm" variant="outline" title="Hacer principal">
                        <Star aria-hidden className="size-3.5" />
                      </SubmitButton>
                    </ActionForm>
                  ) : null}
                  <ActionForm action={moveImage} hidden={{ ...ids, image_id: img.id, direction: "up" }} inlineMessage>
                    <SubmitButton size="sm" variant="outline" disabled={index === 0} title="Mover antes">
                      <ArrowUp aria-hidden className="size-3.5" />
                    </SubmitButton>
                  </ActionForm>
                  <ActionForm action={moveImage} hidden={{ ...ids, image_id: img.id, direction: "down" }} inlineMessage>
                    <SubmitButton size="sm" variant="outline" disabled={index === images.length - 1} title="Mover después">
                      <ArrowDown aria-hidden className="size-3.5" />
                    </SubmitButton>
                  </ActionForm>
                  <ActionForm action={deleteImage} hidden={{ ...ids, image_id: img.id }} inlineMessage>
                    <SubmitButton size="sm" variant="ghost" className="text-danger" title="Eliminar fotografía">
                      <Trash2 aria-hidden className="size-3.5" />
                    </SubmitButton>
                  </ActionForm>
                </div>
                <ActionForm action={updateImageAlt} hidden={{ ...ids, image_id: img.id }} inlineMessage className="flex gap-1">
                  <input name="alt" defaultValue={img.alt} placeholder="Texto alternativo" aria-label="Texto alternativo" className={`${inputClass} h-9`} />
                  <SubmitButton size="sm" variant="outline">
                    OK
                  </SubmitButton>
                </ActionForm>
              </li>
            ))}
          </ul>

          <ActionForm action={uploadProductImage} hidden={ids} className="mt-4 rounded-sm bg-ivory-soft p-3">
            <p className="mb-2 text-sm font-medium">Subir fotografía</p>
            <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <Field label="Archivo (JPG, PNG, WebP, AVIF · máx. 8 MB) · proporción 4:5">
                <input name="file" type="file" required accept="image/jpeg,image/png,image/webp,image/avif" className="block w-full text-sm" />
              </Field>
              <Field label="Texto alternativo">
                <input name="alt" placeholder={product.name} className={inputClass} />
              </Field>
              <SubmitButton size="md">Subir</SubmitButton>
            </div>
          </ActionForm>
        </Surface>
      </div>

      {/* Estado y publicación */}
      <aside className="space-y-6 xl:sticky xl:top-24">
        <Surface title="Estado">
          <ProductStatusBadges status={product.status} published={product.published} />
          <div className="mt-4 flex flex-wrap gap-2">
            {(["draft", "active", "archived"] as const)
              .filter((s) => s !== product.status)
              .map((s) => (
                <ActionForm key={s} action={setProductStatus} hidden={{ ...ids, status: s }} inlineMessage>
                  <SubmitButton size="sm" variant={s === "active" ? "primary" : "outline"}>
                    {s === "active" ? "Activar" : s === "archived" ? "Archivar" : "Pasar a borrador"}
                  </SubmitButton>
                </ActionForm>
              ))}
          </div>
          <p className="mt-3 text-xs text-ink/55">
            Activo = disponible para vender internamente. Publicar lo muestra en la web.
          </p>
        </Surface>

        <Surface title="Publicación en la web">
          <ul className="space-y-1.5 text-sm">
            <Requirement ok={readiness.active}>Producto activo</Requirement>
            <Requirement ok={readiness.pricedVariant}>Variante activa con SKU y precio</Requirement>
            <Requirement ok={readiness.primaryImage}>Imagen principal</Requirement>
          </ul>
          <ActionForm action={setProductPublished} hidden={{ ...ids, published: String(!product.published) }} className="mt-4">
            {product.published ? (
              <SubmitButton variant="outline" className="w-full">
                Retirar de la web
              </SubmitButton>
            ) : (
              <SubmitButton className="w-full" disabled={!canPublish} title={canPublish ? undefined : "Completa los requisitos"}>
                Publicar
              </SubmitButton>
            )}
          </ActionForm>
          {product.published ? (
            <Link
              href={`/producto/${product.slug}`}
              target="_blank"
              className="mt-3 inline-flex items-center gap-1 text-xs text-wine hover:underline"
            >
              Ver en la web <ExternalLink aria-hidden className="size-3" />
            </Link>
          ) : null}
          <p className="mt-3 text-xs text-ink/55">Material, medidas y cuidados vacíos se muestran como “Por documentar”.</p>
        </Surface>

        {canDelete && product.status === "draft" ? (
          <Surface title="Eliminar">
            <p className="mb-3 text-xs text-ink/60">
              Solo los borradores sin inventario registrado pueden eliminarse. Se borran también sus fotografías. Si ya
              tiene inventario, archívalo para conservar el historial.
            </p>
            <ActionForm action={deleteDraftProduct} hidden={ids}>
              <SubmitButton variant="ghost" className="text-danger">
                <Trash2 aria-hidden className="size-4" /> Eliminar borrador
              </SubmitButton>
            </ActionForm>
          </Surface>
        ) : null}
      </aside>
    </div>
  );
}

function Requirement({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className={ok ? "flex items-center gap-2 text-success" : "flex items-center gap-2 text-ink/60"}>
      {ok ? <Check aria-hidden className="size-4" /> : <Minus aria-hidden className="size-4" />}
      <span>
        {children}
        <span className="sr-only">{ok ? " — cumplido" : " — pendiente"}</span>
      </span>
    </li>
  );
}
