"use client";

import { AlertTriangle, CheckCircle2, Lock, MapPin, ShieldCheck, UserPlus, X } from "lucide-react";
import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { inviteUser, updateUserAccess, type UserActionResult } from "@/lib/users/admin-actions";
import { cn } from "@/lib/cn";
import { ROLE_LABELS } from "@/lib/roles";
import type { ManagedUser } from "@/lib/users/admin-users";
import { Surface } from "../ui";

type Loc = { id: string; name: string; code: string };
type AssignableRole = "operation" | "seller";

const initial: UserActionResult = { ok: false, message: null };
const inputClass =
  "h-11 w-full rounded-sm border border-ink/20 bg-surface px-3 text-base outline-none focus:border-wine focus:ring-1 focus:ring-wine";

const ROLE_OPTIONS: Array<{ value: AssignableRole; label: string; hint: string }> = [
  { value: "seller", label: "Vendedor", hint: "Vende y consulta inventario de sus ubicaciones." },
  { value: "operation", label: "Operación", hint: "Opera sus ubicaciones y recibe mercancía autorizada." },
];

/**
 * Gestión de usuarios (solo se renderiza para admin; la decisión es del
 * servidor). Ocultar acciones aquí es comodidad: cada acción vuelve a verificar
 * admin en servidor y en la base de datos.
 */
export function UserManagement({ users, locations, currentUserId }: { users: ManagedUser[]; locations: Loc[]; currentUserId: string }) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const locationName = (id: string) => locations.find((l) => l.id === id)?.name ?? "—";

  return (
    <Surface
      title={`Usuarios (${users.length})`}
      action={
        <Button size="sm" onClick={() => setInviteOpen(true)}>
          <UserPlus aria-hidden className="size-4" /> Invitar usuario
        </Button>
      }
      flush
    >
      <ul className="divide-y divide-ink/5">
        {users.map((u) => {
          const isSelf = u.id === currentUserId;
          const protectedUser = u.dbRole === "admin";
          return (
            <li key={u.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <p className="font-medium">
                  {u.name} {isSelf ? <span className="text-xs font-normal text-ink/50">(tú)</span> : null}
                </p>
                <p className="break-all text-xs text-ink/55">{u.email}</p>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <Badge tone="wine">{ROLE_LABELS[u.role]}</Badge>
                  <StatusBadge user={u} />
                  {u.dbRole === "admin" ? (
                    <Badge tone="neutral">Todas las ubicaciones</Badge>
                  ) : u.locationIds.length ? (
                    u.locationIds.map((id) => (
                      <Badge key={id} tone="neutral">
                        <MapPin aria-hidden className="size-3" /> {locationName(id)}
                      </Badge>
                    ))
                  ) : (
                    <Badge tone="warning">Sin ubicación</Badge>
                  )}
                </div>
                {u.needsReview ? (
                  <p className="flex items-center gap-1 pt-1 text-xs text-warning">
                    <AlertTriangle aria-hidden className="size-3.5" /> {u.needsReview}
                  </p>
                ) : null}
              </div>
              {protectedUser ? (
                <p className="flex items-center gap-1 text-xs text-ink/50 sm:max-w-[12rem] sm:text-right">
                  <Lock aria-hidden className="size-3.5 shrink-0" /> Administrador: cambios solo por procedimiento protegido
                </p>
              ) : (
                <Button size="sm" variant="outline" onClick={() => setEditing(u)} className="self-start sm:self-center">
                  Gestionar acceso
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="border-t border-ink/10 px-4 py-3 text-xs text-ink/55">
        Desactivar quita el acceso al panel sin borrar la cuenta ni su historial. Las contraseñas las gestiona Supabase
        Auth: nadie en MÓR puede verlas.
      </p>

      {inviteOpen ? <InviteDialog locations={locations} onClose={() => setInviteOpen(false)} /> : null}
      {editing ? (
        <AccessDialog key={editing.id} user={editing} locations={locations} onClose={() => setEditing(null)} />
      ) : null}
    </Surface>
  );
}

function StatusBadge({ user }: { user: ManagedUser }) {
  if (user.pendingInvite) return <Badge tone="info">Invitación pendiente</Badge>;
  return user.active ? <Badge tone="success">Activo</Badge> : <Badge tone="danger">Inactivo</Badge>;
}

// -----------------------------------------------------------------------------
// Diálogo base (estilo MÓR; hoja inferior en móvil)
// -----------------------------------------------------------------------------
function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Cerrar" className="absolute inset-0 bg-ink/45" onClick={onClose} />
      <div className="relative flex max-h-[92dvh] w-full flex-col rounded-t-lg bg-surface shadow-sheet sm:max-w-lg sm:rounded-lg">
        <div className="flex items-start justify-between gap-3 border-b border-ink/10 px-5 py-4">
          <h2 ref={headingRef} tabIndex={-1} className="font-display text-2xl leading-tight outline-none">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-2 flex size-10 items-center justify-center">
            <X className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  );
}

function ResultMessage({ state }: { state: UserActionResult }) {
  if (!state.message) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={cn(
        "mt-4 flex items-start gap-2 rounded-sm px-3 py-2 text-sm",
        state.ok ? "bg-success/10 text-success" : "bg-danger/10 text-danger",
      )}
    >
      {state.ok ? <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0" /> : <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />}
      {state.message}
    </p>
  );
}

function RoleChoice({ value, onChange }: { value: AssignableRole; onChange: (r: AssignableRole) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-xs font-medium text-ink/70">Rol</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {ROLE_OPTIONS.map((o) => (
          <label
            key={o.value}
            className={cn(
              "flex cursor-pointer flex-col rounded-sm border px-3 py-2",
              value === o.value ? "border-wine bg-wine/5" : "border-ink/15",
            )}
          >
            <span className="flex items-center gap-2 text-sm font-medium">
              <input type="radio" name="role" value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="accent-wine" />
              {o.label}
            </span>
            <span className="mt-0.5 text-xs text-ink/55">{o.hint}</span>
          </label>
        ))}
      </div>
      <p className="mt-2 flex items-center gap-1 text-[0.6875rem] text-ink/50">
        <ShieldCheck aria-hidden className="size-3.5" /> El rol Administrador no se asigna desde el panel.
      </p>
    </fieldset>
  );
}

function LocationChoice({ locations, selected, onToggle }: { locations: Loc[]; selected: Set<string>; onToggle: (id: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-xs font-medium text-ink/70">Ubicaciones</legend>
      <div className="flex flex-wrap gap-2">
        {locations.map((l) => (
          <label
            key={l.id}
            className={cn(
              "flex h-11 cursor-pointer items-center gap-2 rounded-sm border px-3 text-sm",
              selected.has(l.id) ? "border-wine bg-wine/5" : "border-ink/15",
            )}
          >
            <input type="checkbox" name="location_ids" value={l.id} checked={selected.has(l.id)} onChange={() => onToggle(l.id)} className="accent-wine" />
            {l.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function useToggleSet(initialIds: string[]) {
  const [selected, setSelected] = useState(() => new Set(initialIds));
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return [selected, toggle] as const;
}

// -----------------------------------------------------------------------------
// Invitar
// -----------------------------------------------------------------------------
function InviteDialog({ locations, onClose }: { locations: Loc[]; onClose: () => void }) {
  const [state, action, pending] = useActionState(inviteUser, initial);
  const [role, setRole] = useState<AssignableRole>("seller");
  const [selected, toggle] = useToggleSet([]);

  if (state.ok) {
    return (
      <Dialog title="Invitación enviada a Supabase" onClose={onClose}>
        <ResultMessage state={state} />
        <p className="mt-3 text-xs text-ink/60">
          La persona recibirá un enlace para crear su contraseña. Mientras no lo use, aparece como “Invitación pendiente”.
        </p>
        <Button className="mt-5 w-full" onClick={onClose}>
          Listo
        </Button>
      </Dialog>
    );
  }

  return (
    <Dialog title="Invitar usuario" onClose={onClose}>
      <form action={action} className="space-y-4">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-ink/70">Nombre</span>
          <input name="name" required maxLength={120} className={inputClass} />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-ink/70">Correo</span>
          <input name="email" type="email" required autoComplete="off" inputMode="email" className={inputClass} />
        </label>
        <RoleChoice value={role} onChange={setRole} />
        <LocationChoice locations={locations} selected={selected} onToggle={toggle} />
        <ResultMessage state={state} />
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={pending || selected.size === 0}>
            {pending ? "Enviando…" : "Enviar invitación"}
          </Button>
        </div>
        {selected.size === 0 ? <p className="text-right text-[0.6875rem] text-ink/50">Elige al menos una ubicación.</p> : null}
      </form>
    </Dialog>
  );
}

// -----------------------------------------------------------------------------
// Gestionar acceso (rol, estado, ubicaciones) con confirmación de cambios sensibles
// -----------------------------------------------------------------------------
function AccessDialog({ user, locations, onClose }: { user: ManagedUser; locations: Loc[]; onClose: () => void }) {
  const [state, dispatch, pending] = useActionState(updateUserAccess, initial);
  const initialRole: AssignableRole = user.dbRole === "operation" ? "operation" : "seller";
  const [role, setRole] = useState<AssignableRole>(initialRole);
  const [active, setActive] = useState(user.active);
  const [selected, toggle] = useToggleSet(user.locationIds);
  const [confirming, setConfirming] = useState(false);

  const locationName = (id: string) => locations.find((l) => l.id === id)?.name ?? "—";
  const removed = user.locationIds.filter((id) => !selected.has(id));
  const sensitive: string[] = [
    ...(user.active && !active ? ["Desactivar: perderá el acceso al panel de inmediato."] : []),
    ...(role !== initialRole ? [`Cambiar rol: ${ROLE_LABELS[user.role]} → ${role === "operation" ? "Operación" : "Vendedor"}.`] : []),
    ...removed.map((id) => `Quitar ubicación: ${locationName(id)}.`),
  ];
  const changed = role !== initialRole || active !== user.active || removed.length > 0 || [...selected].some((id) => !user.locationIds.includes(id));

  const submit = () => {
    const fd = new FormData();
    fd.set("user_id", user.id);
    fd.set("role", role);
    fd.set("active", String(active));
    selected.forEach((id) => fd.append("location_ids", id));
    startTransition(() => dispatch(fd));
  };

  if (state.ok) {
    return (
      <Dialog title={user.name} onClose={onClose}>
        <ResultMessage state={state} />
        <Button className="mt-5 w-full" onClick={onClose}>
          Listo
        </Button>
      </Dialog>
    );
  }

  if (confirming) {
    return (
      <Dialog title="Confirmar cambios" onClose={() => setConfirming(false)}>
        <p className="text-sm text-ink/70">
          Vas a aplicar estos cambios a <strong>{user.name}</strong>:
        </p>
        <ul className="mt-3 space-y-2">
          {sensitive.map((s) => (
            <li key={s} className="flex items-start gap-2 rounded-sm bg-warning/10 px-3 py-2 text-sm text-warning">
              <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" /> {s}
            </li>
          ))}
        </ul>
        <ResultMessage state={state} />
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => setConfirming(false)} disabled={pending}>
            Volver
          </Button>
          <Button variant="dark" onClick={submit} disabled={pending}>
            {pending ? "Aplicando…" : "Confirmar"}
          </Button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title={user.name} onClose={onClose}>
      <p className="mb-4 break-all text-xs text-ink/55">{user.email}</p>
      <div className="space-y-5">
        <RoleChoice value={role} onChange={setRole} />
        <LocationChoice locations={locations} selected={selected} onToggle={toggle} />
        <fieldset>
          <legend className="mb-2 text-xs font-medium text-ink/70">Estado</legend>
          <div className="grid grid-cols-2 gap-2">
            {[
              { v: true, label: "Activo" },
              { v: false, label: "Inactivo" },
            ].map((o) => (
              <label
                key={o.label}
                className={cn(
                  "flex h-11 cursor-pointer items-center gap-2 rounded-sm border px-3 text-sm",
                  active === o.v ? "border-wine bg-wine/5" : "border-ink/15",
                )}
              >
                <input type="radio" name="active" checked={active === o.v} onChange={() => setActive(o.v)} className="accent-wine" />
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      {active && selected.size === 0 ? (
        <p className="mt-3 text-xs text-danger">Un usuario activo necesita al menos una ubicación.</p>
      ) : null}
      <ResultMessage state={state} />
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          disabled={!changed || pending || (active && selected.size === 0)}
          onClick={() => (sensitive.length ? setConfirming(true) : submit())}
        >
          {pending ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </Dialog>
  );
}
