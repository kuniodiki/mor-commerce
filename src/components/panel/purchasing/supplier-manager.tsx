"use client";

import { ExternalLink, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ActionForm, Field, SubmitButton, inputClass } from "@/components/panel/catalog/action-form";
import { Badge } from "@/components/ui/badge";
import type { Supplier } from "@/lib/data/purchasing";
import { SUPPLIER_KIND_LABELS } from "@/lib/purchasing/labels";
import { createSupplier, setSupplierActive, updateSupplier } from "@/lib/purchasing/actions";
import { Surface } from "../ui";

function SupplierFields({ supplier }: { supplier?: Supplier }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <Field label="Tienda / vendedor" hint="La tienda concreta, p. ej. YHPUP (no “AliExpress”).">
        <input name="name" required maxLength={120} defaultValue={supplier?.name} className={inputClass} />
      </Field>
      <Field label="Origen">
        <select name="kind" defaultValue={supplier?.kind ?? ""} className={inputClass}>
          <option value="">Sin especificar</option>
          {Object.entries(SUPPLIER_KIND_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="URL (opcional)">
        <input name="url" type="url" maxLength={500} defaultValue={supplier?.url ?? ""} placeholder="https://" className={inputClass} />
      </Field>
      <Field label="Contacto (opcional)">
        <input name="contact" maxLength={300} defaultValue={supplier?.contact ?? ""} className={inputClass} />
      </Field>
      <Field label="Notas internas (opcional)" className="sm:col-span-2">
        <textarea name="notes" maxLength={2000} rows={2} defaultValue={supplier?.notes ?? ""} className={`${inputClass} h-auto py-2`} />
      </Field>
    </div>
  );
}

export function SupplierManager({ suppliers }: { suppliers: Supplier[] }) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const q = query.trim().toLowerCase();
  const visible = suppliers.filter((s) => !q || s.name.toLowerCase().includes(q) || (s.contact ?? "").toLowerCase().includes(q));

  return (
    <div className="space-y-4">
      <Surface title="Nuevo proveedor">
        <ActionForm action={createSupplier} className="space-y-3">
          <SupplierFields />
          <SubmitButton>Crear proveedor</SubmitButton>
        </ActionForm>
      </Surface>

      <label className="relative block">
        <span className="sr-only">Buscar proveedor</span>
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink/40" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nombre o contacto"
          className="h-12 w-full rounded-sm border border-ink/15 bg-surface pl-10 pr-3 text-base"
        />
      </label>

      <Surface flush>
        {visible.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-ink/55">
            {suppliers.length === 0 ? "Todavía no hay proveedores." : "Sin resultados."}
          </p>
        ) : (
          <ul className="divide-y divide-ink/5">
            {visible.map((s) => (
              <li key={s.id} className="px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      {s.name}{" "}
                      {s.active ? null : (
                        <Badge tone="neutral" className="ml-1">
                          Inactivo
                        </Badge>
                      )}
                    </p>
                    <p className="text-xs text-ink/55">
                      {s.kind ? SUPPLIER_KIND_LABELS[s.kind] : "Origen sin especificar"}
                      {s.contact ? ` · ${s.contact}` : ""}
                    </p>
                    {s.url ? (
                      <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-wine hover:underline">
                        Tienda <ExternalLink aria-hidden className="size-3" />
                      </a>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/panel/compras?proveedor=${s.id}`} className="inline-flex min-h-11 items-center px-2 text-xs text-wine hover:underline">
                      Compras
                    </Link>
                    <button
                      type="button"
                      aria-expanded={editing === s.id}
                      onClick={() => setEditing(editing === s.id ? null : s.id)}
                      className="min-h-11 rounded-sm px-3 text-sm text-wine ring-1 ring-inset ring-wine/30"
                    >
                      Editar
                    </button>
                    <ActionForm action={setSupplierActive} hidden={{ supplier_id: s.id, active: String(!s.active) }} inlineMessage>
                      <SubmitButton size="sm" variant="ghost">
                        {s.active ? "Desactivar" : "Activar"}
                      </SubmitButton>
                    </ActionForm>
                  </div>
                </div>
                {editing === s.id ? (
                  <ActionForm action={updateSupplier} hidden={{ supplier_id: s.id }} className="mt-3 space-y-3 rounded-sm bg-ivory-soft p-3">
                    <SupplierFields supplier={s} />
                    <SubmitButton>Guardar</SubmitButton>
                  </ActionForm>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Surface>
      <p className="text-xs text-ink/50">Un proveedor con compras no se borra: se desactiva y conserva su historial.</p>
    </div>
  );
}
