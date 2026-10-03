import { MessageCircle } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { whatsappHref } from "@/config/site";

/**
 * Botón de consulta por WhatsApp. Si el número no está configurado
 * (NEXT_PUBLIC_WHATSAPP_NUMBER) se muestra deshabilitado con su motivo.
 */
export function WhatsAppButton({
  message,
  variant = "primary",
  label = "Consultar por WhatsApp",
}: {
  message?: string;
  variant?: "primary" | "dark" | "outline" | "outline-light";
  label?: string;
}) {
  const href = whatsappHref(message);

  if (!href) {
    return (
      <div className="space-y-2">
        <span aria-disabled="true" className={buttonClasses(variant, "lg-caps", "w-full sm:w-auto")}>
          <MessageCircle aria-hidden className="size-4" />
          {label}
        </span>
        <p className="text-xs opacity-60">WhatsApp pendiente de configurar.</p>
      </div>
    );
  }

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClasses(variant, "lg-caps", "w-full sm:w-auto")}>
      <MessageCircle aria-hidden className="size-4" />
      {label}
    </a>
  );
}
