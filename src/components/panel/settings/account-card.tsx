import { KeyRound, LogOut } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { signOut } from "@/lib/auth/actions";
import type { Location } from "@/types/domain";
import { Surface } from "../ui";

/**
 * "Mi cuenta": lo único que ven operación y vendedor en Configuración.
 * Solo datos del propio usuario, ya cargados en su sesión de servidor.
 */
export function AccountCard({
  name,
  email,
  roleLabel,
  active,
  locations,
  allLocations,
  live,
}: {
  name: string;
  email: string | null;
  roleLabel: string;
  active: boolean;
  locations: Location[];
  /** Admin opera en todas las ubicaciones. */
  allLocations?: boolean;
  /** Modo real: muestra cambiar contraseña y cerrar sesión. */
  live: boolean;
}) {
  return (
    <Surface title="Mi cuenta">
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-ink/55">Nombre</dt>
          <dd className="mt-0.5 font-medium">{name}</dd>
        </div>
        {email ? (
          <div>
            <dt className="text-xs text-ink/55">Correo</dt>
            <dd className="mt-0.5 break-all">{email}</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-xs text-ink/55">Rol</dt>
          <dd className="mt-1">
            <Badge tone="wine">{roleLabel}</Badge>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink/55">Estado</dt>
          <dd className="mt-1">{active ? <Badge tone="success">Activa</Badge> : <Badge tone="danger">Inactiva</Badge>}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-ink/55">{allLocations ? "Ubicaciones (todas)" : "Ubicaciones asignadas"}</dt>
          <dd className="mt-1 flex flex-wrap gap-1.5">
            {locations.length ? (
              locations.map((l) => (
                <Badge key={l.id} tone="neutral">
                  {l.name}
                </Badge>
              ))
            ) : (
              <span className="text-ink/55">Sin ubicaciones asignadas</span>
            )}
          </dd>
        </div>
      </dl>

      {live ? (
        <div className="mt-6 flex flex-wrap gap-2 border-t border-ink/10 pt-4">
          <Link href="/panel/cuenta/contrasena" className={buttonClasses("outline", "sm")}>
            <KeyRound aria-hidden className="size-4" /> Cambiar contraseña
          </Link>
          <form action={signOut}>
            <button type="submit" className={buttonClasses("ghost", "sm")}>
              <LogOut aria-hidden className="size-4" /> Cerrar sesión
            </button>
          </form>
        </div>
      ) : null}
      <p className="mt-4 text-xs text-ink/50">Para cambiar tu rol o tus ubicaciones, contacta a la administración.</p>
    </Surface>
  );
}
