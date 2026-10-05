import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, TriangleAlert } from "lucide-react";
import { dataSource } from "@/config/demo";
import { guardPanelPage, requireStaff, type StaffSession } from "@/lib/auth/session";
import { getInventory, getReconciliation } from "@/lib/data/inventory";
import { cn } from "@/lib/cn";
import { InventoryView } from "@/components/panel/views/inventory-view";
import { InventoryList } from "@/components/panel/inventory/inventory-list";
import { PageHeader, Stat, Surface } from "@/components/panel/ui";

export const metadata: Metadata = { title: "Inventario" };

/** Roles con acceso a inventario en Fase 3A (seller: sin cambios todavía). */
const INVENTORY_ROLES = new Set<StaffSession["dbRole"]>(["admin", "operation"]);

export default async function Page({ searchParams }: PageProps<"/panel/inventario">) {
  if (dataSource !== "supabase") {
    await guardPanelPage();
    return <InventoryView />;
  }

  const session = await requireStaff();
  if (!INVENTORY_ROLES.has(session.dbRole)) {
    return (
      <>
        <PageHeader title="Inventario" />
        <Surface>
          <p className="text-sm text-ink/70">El inventario para vendedores se habilitará en una siguiente fase.</p>
        </Surface>
      </>
    );
  }

  const locations = session.locations.filter((l) => l.status === "activa");
  const params = await searchParams;
  const requested = typeof params.ubicacion === "string" ? params.ubicacion.toUpperCase() : null;
  const location =
    locations.find((l) => l.code === requested) ?? locations.find((l) => l.code === "PZR") ?? locations[0] ?? null;

  if (!location) {
    return (
      <>
        <PageHeader title="Inventario" />
        <Surface>
          <p className="text-sm text-ink/70">No tienes ubicaciones asignadas. Pide al administrador que te asigne una.</p>
        </Surface>
      </>
    );
  }

  const isAdmin = session.dbRole === "admin";
  const [{ rows, summary }, reconciliation] = await Promise.all([
    getInventory(location.id),
    isAdmin ? getReconciliation(location.id) : Promise.resolve(null),
  ]);

  return (
    <>
      <PageHeader
        title="Inventario"
        description={`${location.name} · existencias por variante`}
        actions={
          <Link href={`/panel/inventario/historial?ubicacion=${location.code}`} className="text-sm text-wine hover:underline">
            Ver movimientos
          </Link>
        }
      />

      {locations.length > 1 ? (
        <nav aria-label="Ubicación" className="mb-4 flex flex-wrap gap-2">
          {locations.map((l) => (
            <Link
              key={l.id}
              href={`/panel/inventario?ubicacion=${l.code}`}
              aria-current={l.id === location.id ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-sm px-3 text-sm ring-1 ring-inset",
                l.id === location.id ? "bg-ink text-ivory ring-ink" : "bg-surface text-ink/70 ring-ink/15",
              )}
            >
              {l.name}
            </Link>
          ))}
        </nav>
      ) : null}

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Disponible" value={summary.available} />
        <Stat label="Dañado" value={summary.damaged} />
        <Stat label="Sin contar" value={summary.uncounted} hint="variantes" />
        <Stat label="Agotadas" value={summary.out} hint={`de ${summary.counted} contadas`} />
      </div>

      {reconciliation ? (
        reconciliation.length === 0 ? (
          <p className="mb-4 flex items-center gap-1.5 text-xs text-success">
            <CheckCircle2 aria-hidden className="size-4" /> Inventario conciliado: los saldos coinciden con los movimientos.
          </p>
        ) : (
          <p role="alert" className="mb-4 flex items-center gap-1.5 rounded-sm bg-danger/10 px-3 py-2 text-xs text-danger">
            <TriangleAlert aria-hidden className="size-4" />
            {reconciliation.length} diferencia(s) entre saldos y movimientos. No se corrigen automáticamente; revisa el
            historial.
          </p>
        )
      ) : null}

      <InventoryList
        rows={rows}
        location={{ id: location.id, code: location.code, name: location.name }}
        canOpen
        canAdjust={isAdmin}
      />

      <p className="mt-3 text-xs text-ink/50">
        Cada cambio queda registrado como movimiento; las cifras no se editan directamente.
        {isAdmin ? null : " Después del conteo inicial, las correcciones las hace el administrador."}
      </p>
    </>
  );
}
