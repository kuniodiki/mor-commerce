import type { Metadata } from "next";
import { WhatsAppButton } from "@/components/store/whatsapp-button";
import { PendingValue } from "@/components/ui/pending";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = { title: "Contacto" };

/**
 * Los datos se leen de siteConfig.contact. Mientras sean null se muestran
 * como "Por confirmar": no se inventan teléfonos, correos ni direcciones.
 */
export default function ContactPage() {
  const { whatsapp, email, instagram, city } = siteConfig.contact;
  const rows: Array<{ label: string; value: React.ReactNode }> = [
    { label: "WhatsApp", value: whatsapp ? `+${whatsapp}` : <PendingValue>Por confirmar</PendingValue> },
    {
      label: "Correo",
      value: email ? (
        <a href={`mailto:${email}`} className="underline underline-offset-4">
          {email}
        </a>
      ) : (
        <PendingValue>Por confirmar</PendingValue>
      ),
    },
    { label: "Instagram", value: instagram ?? <PendingValue>Por confirmar</PendingValue> },
    { label: "Ciudad", value: city ?? <PendingValue>Por confirmar</PendingValue> },
  ];

  return (
    <div className="container-site grid gap-16 pb-24 pt-12 md:pt-20 lg:grid-cols-12">
      <header className="lg:col-span-6">
        <p className="label-caps text-wine">Contacto</p>
        <h1 className="mt-4 font-display text-6xl leading-none md:text-8xl">Hablemos</h1>
        <p className="mt-6 max-w-md text-base leading-relaxed text-ink/70">
          Para consultar una pieza, disponibilidad o cualquier duda sobre MÓR.
        </p>
        <div className="mt-10">
          <WhatsAppButton message="Hola, quiero hacer una consulta sobre MÓR." />
        </div>
      </header>

      <dl className="divide-y divide-ink/10 self-end border-y border-ink/10 lg:col-span-5 lg:col-start-8">
        {rows.map((r) => (
          <div key={r.label} className="flex items-baseline justify-between gap-6 py-5">
            <dt className="label-caps text-ink/55">{r.label}</dt>
            <dd className="text-right text-sm">{r.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
