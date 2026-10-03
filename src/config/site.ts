/**
 * Configuración pública del sitio.
 * Contacto: datos marcados como "Contacto confirmado" en el Brand Kit (pág. 5)
 * y en references/brand/web/brand-tokens.json. Lo que no está
 * confirmado (correo, ciudad) queda en `null` y se muestra "Por confirmar".
 */
const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim() || "5217821964154";

export const siteConfig = {
  name: "MÓR",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  /** Frase oficial del Brand Kit. */
  description: "Una pieza. Mucha personalidad.",
  /** Frase oficial del catálogo maestro. */
  tagline: "Haz que el look sea tuyo.",
  locale: "es-MX",
  currency: "MXN",
  timeZone: "America/Mexico_City",
  contact: {
    website: "morjoyeria.com",
    whatsapp,
    whatsappDisplay: "+52 1 782 196 4154",
    instagram: { handle: "@morjoyeria.mx", url: "https://www.instagram.com/morjoyeria.mx/" },
    facebook: { label: "MÓR", url: "https://www.facebook.com/people/M%C3%93R/61578953372569/" },
    email: null as string | null,
    city: null as string | null,
  },
} as const;

export const storeNav = [
  { label: "Colecciones", href: "/colecciones" },
  { label: "Anillos", href: "/categoria/anillos" },
  { label: "Aretes", href: "/categoria/aretes" },
  { label: "Collares", href: "/categoria/collares" },
  { label: "Pulseras", href: "/categoria/pulseras" },
] as const;

export const infoNav = [
  { label: "Cuidados", href: "/cuidados" },
  { label: "Envíos", href: "/envios" },
  { label: "Cambios", href: "/cambios" },
  { label: "Contacto", href: "/contacto" },
] as const;

export function whatsappHref(message?: string): string | null {
  if (!siteConfig.contact.whatsapp) return null;
  const text = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${siteConfig.contact.whatsapp}${text}`;
}
