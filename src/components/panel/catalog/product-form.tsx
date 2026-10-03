import type { ActionResult } from "@/lib/catalog/admin-actions";
import type { Tables } from "@/types/database.types";
import { ActionForm, Field, SubmitButton, inputClass } from "./action-form";

type Action = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

/** Datos generales del producto. Campos vacíos = "por documentar" (null). */
export function ProductForm({
  action,
  product,
  categories,
  collections,
  submitLabel,
}: {
  action: Action;
  product?: Tables<"products">;
  categories: { id: string; name: string; active: boolean }[];
  collections: { id: string; name: string }[];
  submitLabel: string;
}) {
  return (
    <ActionForm action={action} hidden={product ? { product_id: product.id } : undefined} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre *" className="sm:col-span-2">
          <input name="name" required maxLength={160} defaultValue={product?.name} className={inputClass} />
        </Field>
        <Field label="Slug (URL)" hint="Vacío = se genera desde el nombre. Ej. anillo-luna">
          <input name="slug" maxLength={120} defaultValue={product?.slug} className={inputClass} pattern="[a-z0-9]+(-[a-z0-9]+)*" />
        </Field>
        <Field label="Código" hint="Segmento del SKU, ej. A001">
          <input name="code" maxLength={12} defaultValue={product?.code ?? ""} className={`${inputClass} uppercase`} />
        </Field>
        <Field label="Categoría *">
          <select name="category_id" required defaultValue={product?.category_id ?? ""} className={inputClass}>
            <option value="" disabled>
              Selecciona…
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.active ? "" : " (inactiva)"}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Colección">
          <select name="collection_id" defaultValue={product?.collection_id ?? ""} className={inputClass}>
            <option value="">Sin colección</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Unidad de venta">
          <select name="unit" defaultValue={product?.unit ?? "piece"} className={inputClass}>
            <option value="piece">Pieza</option>
            <option value="pair">Par (aretes)</option>
            <option value="set">Juego</option>
          </select>
        </Field>
        <Field label="Descripción" className="sm:col-span-2">
          <textarea name="description" rows={3} defaultValue={product?.description ?? ""} className={`${inputClass} h-auto py-2`} />
        </Field>
        <Field label="Material" hint="Solo si está documentado por el proveedor.">
          <input name="material" defaultValue={product?.material ?? ""} className={inputClass} />
        </Field>
        <Field label="Acabado" hint="Solo si está confirmado.">
          <input name="finish" defaultValue={product?.finish ?? ""} className={inputClass} />
        </Field>
        <Field label="Medidas / talla">
          <input name="measurements" defaultValue={product?.measurements ?? ""} className={inputClass} />
        </Field>
        <Field label="Cuidados">
          <input name="care_notes" defaultValue={product?.care_notes ?? ""} className={inputClass} />
        </Field>
      </div>
      <SubmitButton>{submitLabel}</SubmitButton>
    </ActionForm>
  );
}
