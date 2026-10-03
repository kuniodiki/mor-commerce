/** Diagrama lineal de estados de un documento (compras, transferencias). */
export function FlowSteps({ steps }: { steps: Array<{ title: string; detail: string }> }) {
  return (
    <ol className="grid gap-px overflow-hidden rounded-md bg-ink/10 sm:grid-cols-2 lg:grid-cols-4">
      {steps.map((s, i) => (
        <li key={s.title} className="bg-surface p-4">
          <p className="text-[0.6875rem] font-medium text-wine">Paso {i + 1}</p>
          <p className="mt-1 text-sm font-semibold">{s.title}</p>
          <p className="mt-1 text-xs leading-relaxed text-ink/60">{s.detail}</p>
        </li>
      ))}
    </ol>
  );
}
