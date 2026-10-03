import type { Metadata } from "next";
import { InfoPage } from "@/components/store/info-page";

export const metadata: Metadata = { title: "Cambios" };

/**
 * Estructura editable. Para publicar una sección aprobada, agrega `body`
 * con el texto final; sin `body` se muestra como "Contenido pendiente".
 */
export default function Page() {
  return (
    <InfoPage
      eyebrow="Información"
      title="Cambios y devoluciones"
      intro="La política comercial de cambios y devoluciones está en revisión. Se publicará aquí una vez aprobada."
      sections={[
        { title: "Plazo para solicitarlo", pendingNote: "Días disponibles para solicitar un cambio o devolución." },
        { title: "Condiciones", pendingNote: "Estado en que debe encontrarse la pieza y qué piezas aplican." },
        { title: "Proceso", pendingNote: "Pasos para solicitar el cambio o devolución." },
        { title: "Reembolsos", pendingNote: "Forma y plazo de reembolso, cuando aplique." },
      ]}
    />
  );
}
