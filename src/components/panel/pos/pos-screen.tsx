"use client";

import { usePanel } from "../panel-context";
import { RequirePermission } from "../require-permission";
import { PhasePending } from "../ui";
import { PosView } from "./pos-view";

/** Reinicia el ticket al cambiar de ubicación: el stock demo es por ubicación. */
function PosScreenDemo() {
  const { activeLocation, role } = usePanel();
  return (
    <RequirePermission permission="sales.create">
      <PosView key={`${role}-${activeLocation?.id}`} />
    </RequirePermission>
  );
}

export function PosScreen() {
  const { mode } = usePanel();
  if (mode === "live") {
    return (
      <PhasePending title="Nueva venta" phase="Fase 4">
        El punto de venta real (transacción, stock e idempotencia) llega en la Fase 4. La demo sigue disponible con NEXT_PUBLIC_DATA_SOURCE=demo.
      </PhasePending>
    );
  }
  return <PosScreenDemo />;
}
