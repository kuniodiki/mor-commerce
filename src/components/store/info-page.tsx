import type { ReactNode } from "react";

export interface InfoSection {
  title: string;
  /** Qué información irá aquí cuando se apruebe. */
  pendingNote: string;
  /** Contenido aprobado. Mientras sea undefined se muestra el estado pendiente. */
  body?: ReactNode;
}

/**
 * Plantilla de página informativa (cuidados, envíos, cambios…).
 * Cada sección muestra su contenido aprobado o un estado "pendiente" honesto.
 */
export function InfoPage({
  eyebrow,
  title,
  intro,
  sections,
  aside,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  sections: InfoSection[];
  aside?: ReactNode;
}) {
  return (
    <article className="container-site pb-24 pt-12 md:pt-20">
      <header className="max-w-3xl">
        <p className="label-caps text-wine">{eyebrow}</p>
        <h1 className="mt-4 font-display text-5xl leading-[1.02] md:text-7xl">{title}</h1>
        <p className="mt-6 max-w-xl text-base leading-relaxed text-ink/70">{intro}</p>
      </header>

      <div className="mt-16 grid gap-16 lg:grid-cols-[1fr_20rem]">
        <ol className="divide-y divide-ink/10 border-y border-ink/10">
          {sections.map((s, i) => (
            <li key={s.title} className="grid gap-3 py-8 md:grid-cols-[4rem_1fr]">
              <span className="font-display text-2xl text-ink/35">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h2 className="font-display text-3xl">{s.title}</h2>
                {s.body ? (
                  <div className="mt-3 max-w-2xl text-sm leading-relaxed text-ink/75">{s.body}</div>
                ) : (
                  <div className="mt-3 max-w-2xl">
                    <p className="label-caps text-[0.625rem] text-wine">Contenido pendiente</p>
                    <p className="mt-2 text-sm leading-relaxed text-ink/60">{s.pendingNote}</p>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
        {aside ? <aside className="lg:pt-8">{aside}</aside> : null}
      </div>
    </article>
  );
}
