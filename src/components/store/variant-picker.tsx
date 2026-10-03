"use client";

import { useState } from "react";
import type { PublicVariant } from "@/lib/data/catalog";
import { cn } from "@/lib/cn";

/** Selector de acabado / talla. Muestra el SKU de la variante elegida. */
export function VariantPicker({ variants }: { variants: PublicVariant[] }) {
  const finishes = unique(variants.map((v) => v.finish));
  const sizes = unique(variants.map((v) => v.size));
  const [finish, setFinish] = useState(finishes[0] ?? null);
  const [size, setSize] = useState(sizes[0] ?? null);

  const selected = variants.find((v) => v.finish === finish && v.size === size) ?? null;
  const sizeAvailable = (s: string) => variants.some((v) => v.finish === finish && v.size === s);

  if (variants.length === 0) return null;

  return (
    <div className="space-y-6">
      {finishes.length > 0 ? (
        <fieldset>
          <legend className="label-caps mb-3 text-ink/60">
            Acabado <span className="ml-2 normal-case tracking-normal text-ink">{finish}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {finishes.map((f) => (
              <Chip key={f} active={f === finish} onClick={() => setFinish(f)}>
                {f}
              </Chip>
            ))}
          </div>
        </fieldset>
      ) : null}

      {sizes.length > 0 ? (
        <fieldset>
          <legend className="label-caps mb-3 text-ink/60">Talla</legend>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => (
              <Chip key={s} active={s === size} disabled={!sizeAvailable(s)} onClick={() => setSize(s)} square>
                {s}
              </Chip>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink/55">Guía de tallas pendiente de publicar.</p>
        </fieldset>
      ) : null}

      <p className="text-xs text-ink/50">
        SKU: <span className="font-mono">{selected?.sku ?? "Combinación no disponible"}</span>
      </p>
    </div>
  );
}

function unique(values: Array<string | null>): string[] {
  return [...new Set(values.filter((v): v is string => v !== null))];
}

function Chip({
  active,
  disabled,
  square,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  square?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "h-11 border text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-35 disabled:line-through",
        square ? "w-11" : "px-4",
        active ? "border-ink bg-ink text-ivory" : "border-ink/25 hover:border-ink",
      )}
    >
      {children}
    </button>
  );
}
