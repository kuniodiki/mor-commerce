"use client";

import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

/**
 * Destino del enlace de invitación/recuperación con la plantilla estándar de
 * Supabase ({{ .ConfirmationURL }}): Supabase verifica el token y redirige aquí
 * con la sesión en el fragmento `#access_token=…&refresh_token=…&type=invite`.
 * El fragmento nunca llega al servidor, por eso se procesa en el navegador:
 * se guarda la sesión en cookies (@supabase/ssr), se limpia la URL y se pasa a
 * "Crea tu contraseña". Los tokens no se muestran ni se registran.
 */
export function InviteCallback() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    // Limpia el fragmento de la barra de direcciones y del historial.
    window.history.replaceState(null, "", window.location.pathname);

    const fail = (message: string) => setError(message);

    if (params.get("error")) {
      const code = params.get("error_code");
      fail(code === "otp_expired" ? "El enlace expiró. Pide una nueva invitación." : "El enlace no es válido.");
      return;
    }

    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    const type = params.get("type");
    if (!accessToken || !refreshToken) {
      fail("El enlace no es válido o ya se usó.");
      return;
    }

    createClient()
      .auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
      .then(({ error: sessionError }) => {
        if (sessionError) {
          fail("No se pudo validar el enlace. Pide una nueva invitación.");
          return;
        }
        const next = type === "invite" || type === "recovery" ? "/panel/cuenta/contrasena" : "/panel";
        window.location.replace(next);
      });
  }, []);

  if (error) {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-sm bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
        <ButtonLink href="/panel/login" variant="outline" className="w-full">
          Ir al acceso
        </ButtonLink>
      </div>
    );
  }

  return <p className="text-sm text-ink/65" aria-live="polite">Validando tu invitación…</p>;
}
