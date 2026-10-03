import { Minus, Plus } from "lucide-react";

export function QuantityStepper({
  value,
  onDecrement,
  onIncrement,
  max,
  min = 1,
  label,
}: {
  value: number;
  onDecrement: () => void;
  onIncrement: () => void;
  max: number;
  min?: number;
  label: string;
}) {
  return (
    <div className="inline-flex h-11 items-center rounded-sm border border-ink/15 bg-surface" role="group" aria-label={label}>
      <button
        type="button"
        onClick={onDecrement}
        disabled={value <= min}
        aria-label="Disminuir cantidad"
        className="flex size-11 items-center justify-center disabled:opacity-30"
      >
        <Minus className="size-4" />
      </button>
      <span className="w-8 text-center text-sm font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={onIncrement}
        disabled={value >= max}
        aria-label="Aumentar cantidad"
        className="flex size-11 items-center justify-center disabled:opacity-30"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}
