import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Página informativa en estilo Cromo: antetítulo naranja en DM Mono, título y entrada. */
export function InfoPage({ eyebrow, title, intro, children }: { eyebrow: string; title: ReactNode; intro?: ReactNode; children: ReactNode }) {
  return (
    <main data-fondo="noche" className="min-w-0 flex-1 bg-noche text-cuerpo text-hueso scheme-dark">
      <div className="mx-auto max-w-3xl px-5 pt-12 pb-20 lg:px-8 lg:pt-20 lg:pb-28">
        <p className="antetitulo text-acento">{eyebrow}</p>
        <h1 className="titulo mt-4 text-[clamp(2.25rem,7vw,3.75rem)] leading-[1.02] tracking-[-0.045em] text-balance">{title}</h1>
        {intro ? <div className="mt-6 max-w-[60ch] text-guia leading-relaxed text-arena [&_strong]:font-normal [&_strong]:text-hueso">{intro}</div> : null}
        <div className="mt-14 grid gap-14 lg:mt-16">{children}</div>
      </div>
    </main>
  );
}

/** Bloque con título. `numbered` muestra el número en DM Mono, como los niveles de la home. */
export function InfoBlock({ id, title, kicker, children, className }: { id?: string; title: string; kicker?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-titulo` : undefined} className={cn("scroll-mt-24 border-t border-linea pt-7", className)}>
      {kicker ? <p className="etiqueta mb-2 text-meta text-tabaco">{kicker}</p> : null}
      <h2 id={id ? `${id}-titulo` : undefined} className="titulo text-titulo-s">{title}</h2>
      <div className="mt-4 grid gap-4 text-arena [&_strong]:font-normal [&_strong]:text-hueso">{children}</div>
    </section>
  );
}

/** Lista con viñeta fina. */
export function InfoList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="grid gap-3">
      {items.map((item, index) => (
        <li key={index} className="flex gap-3.5">
          <span aria-hidden="true" className="mt-[0.7em] h-px w-3 shrink-0 bg-tabaco" />
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** Pasos numerados en DM Mono («01», «02»…). */
export function InfoSteps({ items }: { items: Array<{ title: string; body: ReactNode }> }) {
  return (
    <ol className="grid border-t border-hueso">
      {items.map((item, index) => (
        <li key={item.title} className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-2 border-b border-linea py-5">
          <span aria-hidden="true" className="etiqueta pt-1 text-meta text-acento">{String(index + 1).padStart(2, "0")}</span>
          <div>
            <h3 className="text-nombre tracking-[-0.02em] text-hueso">{item.title}</h3>
            <div className="mt-1.5 grid gap-3 text-arena [&_strong]:font-normal [&_strong]:text-hueso">{item.body}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}
