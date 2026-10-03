"use client";

import { ArrowLeftRight, PackageCheck, Send } from "lucide-react";
import { usePanel } from "../panel-context";
import { RequirePermission } from "../require-permission";
import { EmptyState, NextPhaseButton, PageHeader, Surface } from "../ui";
import { FlowSteps } from "./flow-steps";

export function TransfersView() {
  const { can } = usePanel();
  return (
    <RequirePermission permission="transfers.receive">
      <PageHeader
        title="Transferencias"
        description="Envío de mercancía entre ubicaciones."
        actions={
          <>
            {can("transfers.create") ? (
              <NextPhaseButton variant="primary" icon={<Send aria-hidden className="size-4" />}>
                Nueva transferencia
              </NextPhaseButton>
            ) : null}
            <NextPhaseButton icon={<PackageCheck aria-hidden className="size-4" />}>Recibir paquete</NextPhaseButton>
          </>
        }
      />

      <Surface flush className="mb-6">
        <EmptyState icon={<ArrowLeftRight className="size-7" />} title="Sin transferencias">
          Aún no hay transferencias. Se habilitan en la Fase 4.
        </EmptyState>
      </Surface>

      <h2 className="mb-3 text-sm font-semibold">Cómo funcionará</h2>
      <FlowSteps
        steps={[
          { title: "Borrador", detail: "Origen, destino y líneas. No mueve unidades." },
          { title: "Despacho", detail: "Valida y descuenta del origen; las piezas pasan a tránsito." },
          { title: "Recepción", detail: "En destino, por cantidad realmente recibida. Parcial o completa." },
          { title: "Discrepancias", detail: "Faltantes o dañados quedan abiertos hasta resolverse con registro." },
        ]}
      />
      <p className="mt-4 text-xs text-ink/55">
        Ejemplo: despachar 5 de 20 piezas de Poza Rica a Puebla deja 15 disponibles en origen y 5 en tránsito; el total
        sigue siendo 20.
      </p>
    </RequirePermission>
  );
}
