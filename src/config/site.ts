/**
 * Configuración pública del sitio. Los datos de contacto están en `null`
 * hasta que se confirmen: la interfaz muestra "Por confirmar" en lugar de
 * inventarlos.
 */
const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim() || null;

export const siteConfig = {
  name: "MÓR",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  description: "Joyería seleccionada con personalidad.",
  locale: "es-MX",
  currency: "MXN",
  timeZone: "America/Mexico_City",
  contact: {
    whatsapp,
    email: null as string | null,
    instagram: null as string | null,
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
