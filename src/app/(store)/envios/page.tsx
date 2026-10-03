import type { Metadata } from "next";
import { InfoPage } from "@/components/store/info-page";

export const metadata: Metadata = { title: "Envíos" };

/**
 * Estructura editable. Para publicar una sección aprobada, agrega `body`
 * con el texto final; sin `body` se muestra como "Contenido pendiente".
 */
export default function Page() {
  return (
    <InfoPage
      eyebrow="Información"
      title="Envíos"
      intro="Cobertura, tarifas y plazos se publicarán cuando estén confirmados. Mientras tanto, consulta disponibilidad directamente con nosotros."
      sections={[
        { title: "Cobertura", pendingNote: "Ciudades y regiones a las que se enviará." },
        { title: "Tarifas", pendingNote: "Costo de envío por zona o monto de compra." },
        { title: "Plazos", pendingNote: "Tiempo estimado de preparación y entrega." },
        { title: "Seguimiento", pendingNote: "Cómo se comunicará la guía de envío y su seguimiento." },
      ]}
    />
  );
}
