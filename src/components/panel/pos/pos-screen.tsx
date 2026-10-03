"use client";

import { usePanel } from "../panel-context";
import { RequirePermission } from "../require-permission";
import { PosView } from "./pos-view";

/** Reinicia el ticket al cambiar de ubicación: el stock demo es por ubicación. */
export function PosScreen() {
  const { activeLocation, role } = usePanel();
  return (
    <RequirePermission permission="sales.create">
      <PosView key={`${role}-${activeLocation?.id}`} />
    </RequirePermission>
  );
}
