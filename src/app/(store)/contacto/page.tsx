import type { Metadata } from "next";
import { WhatsAppButton } from "@/components/store/whatsapp-button";
import { PendingValue } from "@/components/ui/pending";
import { siteConfig, whatsappHref } from "@/config/site";

export const metadata: Metadata = { title: "Contacto" };

/**
 * Datos de siteConfig.contact (confirmados en el Brand Kit). Lo no confirmado
 * se muestra como "Por confirmar": no se inventan correos ni direcciones.
 */
export default function ContactPage() {
  const { whatsappDisplay, email, instagram, facebook, website, city } = siteConfig.contact;
  const wa = whatsappHref();
  const link = "underline decoration-wine/40 underline-offset-4 hover:text-wine";

  const rows: Array<{ label: string; value: React.ReactNode }> = [
    {
      label: "WhatsApp",
      value: wa ? (
        <a href={wa} target="_blank" rel="noopener noreferrer" className={link}>
          {whatsappDisplay}
        </a>
      ) : (
        <PendingValue>Por confirmar</PendingValue>
      ),
    },
    {
      label: "Instagram",
      value: (
        <a href={instagram.url} target="_blank" rel="noopener noreferrer" className={link}>
          {instagram.handle}
        </a>
      ),
    },
    {
      label: "Facebook",
      value: (
        <a href={facebook.url} target="_blank" rel="noopener noreferrer" className={link}>
          {facebook.label}
        </a>
      ),
    },
    { label: "Web", value: website },
    {
      label: "Correo",
      value: email ? (
        <a href={`mailto:${email}`} className={link}>
          {email}
        </a>
      ) : (
        <PendingValue>Por confirmar</PendingValue>
      ),
    },
    { label: "Ciudad", value: city ?? <PendingValue>Por confirmar</PendingValue> },
  ];

  return (
    <div className="container-site grid gap-16 pb-24 pt-12 md:pt-20 lg:grid-cols-12">
      <header className="lg:col-span-6">
        <p className="label-caps text-wine">MÓR / Contacto</p>
        <h1 className="mt-4 font-display text-6xl leading-[0.98] text-wine md:text-8xl">{siteConfig.tagline}</h1>
        <p className="mt-6 max-w-md text-base leading-relaxed text-ink/70">Escríbenos con el nombre o SKU.</p>
        <div className="mt-10">
          <WhatsAppButton message="Hola, quiero hacer una consulta sobre MÓR." />
        </div>
      </header>

      <dl className="divide-y divide-ink/10 self-end border-y border-wine/40 lg:col-span-5 lg:col-start-8">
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
