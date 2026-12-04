import type { ReactNode } from "react";

/** Página de mensaje corto (404, error): antetítulo, título, texto y acciones. */
export function MessagePage({ eyebrow, title, text, children }: { eyebrow: string; title: string; text: string; children: ReactNode }) {
  return (
    <main data-fondo="noche" className="grid min-w-0 flex-1 place-items-center bg-noche px-5 py-24 text-hueso scheme-dark">
      <div className="max-w-xl">
        <p className="antetitulo text-acento">{eyebrow}</p>
        <h1 className="titulo mt-4 text-[clamp(2.25rem,7vw,3.5rem)] leading-[1.02] tracking-[-0.045em] text-balance">{title}</h1>
        <p className="mt-5 text-guia text-arena">{text}</p>
        <div className="mt-8 flex flex-wrap gap-3">{children}</div>
      </div>
    </main>
  );
}
