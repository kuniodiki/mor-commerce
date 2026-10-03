import { DEMO_LABEL } from "@/config/demo";

/** Franja superior visible en toda la web cuando el modo demo está activo. */
export function DemoStrip() {
  return (
    <div role="note" className="bg-ink px-4 py-2 text-center text-[0.6875rem] tracking-wide text-ivory/80">
      <span className="font-semibold uppercase tracking-[0.16em] text-gold">{DEMO_LABEL}</span>
      <span className="mx-2 text-ivory/30">·</span>
      Revisión local. Los productos mostrados son ficticios y no están a la venta.
    </div>
  );
}
