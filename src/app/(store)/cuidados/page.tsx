import type { Metadata } from "next";
import { InfoPage } from "@/components/store/info-page";

export const metadata: Metadata = { title: "Cuidados" };

/**
 * Estructura editable. Para publicar una sección aprobada, agrega `body`
 * con el texto final; sin `body` se muestra como "Contenido pendiente".
 */
export default function Page() {
  return (
    <InfoPage
      eyebrow="Guía"
      title="Cuidados de tus piezas"
      intro="Las recomendaciones de cuidado dependen del material de cada pieza. Se publicarán cuando los materiales estén documentados."
      sections={[
        { title: "Uso diario", pendingNote: "Recomendaciones de uso según el material verificado de cada pieza." },
        { title: "Limpieza", pendingNote: "Cómo limpiar cada tipo de pieza sin dañarla. Pendiente de confirmar por material." },
        { title: "Almacenamiento", pendingNote: "Cómo guardar las piezas para conservarlas. Incluirá el empaque de MÓR cuando esté definido." },
        { title: "Agua, perfumes y cosméticos", pendingNote: "Indicaciones de contacto con agua y productos. No se publicarán afirmaciones sin documentación del proveedor." },
      ]}
    />
  );
}
