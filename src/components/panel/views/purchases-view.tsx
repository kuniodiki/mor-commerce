"use client";

import { PackageCheck, Plus, Truck } from "lucide-react";
import { RequirePermission } from "../require-permission";
import { EmptyState, NextPhaseButton, PageHeader, Surface } from "../ui";
import { FlowSteps } from "./flow-steps";

export function PurchasesView() {
  return (
    <RequirePermission permission="purchases.manage">
      <PageHeader
        title="Compras"
        description="Órdenes a proveedores y recepciones de mercancía."
        actions={
          <>
            <NextPhaseButton variant="primary" icon={<Plus aria-hidden className="size-4" />}>
              Nueva orden
            </NextPhaseButton>
            <NextPhaseButton icon={<PackageCheck aria-hidden className="size-4" />}>Registrar recepción</NextPhaseButton>
          </>
        }
      />

      <Surface flush className="mb-6">
        <EmptyState icon={<Truck className="size-7" />} title="Sin órdenes de compra">
          Aún no hay compras registradas. Proveedores, órdenes y recepciones se habilitan en la Fase 3.
        </EmptyState>
      </Surface>

      <h2 className="mb-3 text-sm font-semibold">Cómo funcionará</h2>
      <FlowSteps
        steps={[
          { title: "Orden de compra", detail: "Proveedor, líneas por variante, moneda y tipo de cambio. No aumenta stock." },
          { title: "Gastos", detail: "Envío, importación y comisiones se reparten proporcionalmente al valor de las líneas." },
          { title: "Recepción", detail: "Total o parcial, en la ubicación destino. Piezas dañadas se registran aparte." },
          { title: "Costo", detail: "Costo promedio ponderado por variante. Visible solo para administración." },
        ]}
      />
    </RequirePermission>
  );
}
