"use client";

import { useEffect, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

export type FaqItem = { id: string; question: string; answer: ReactNode };

/**
 * Acordeones nativos (<details>): accesibles con teclado y lector de pantalla sin ARIA extra.
 * Cada pregunta tiene su ancla; si la URL trae #id, esa pregunta se abre.
 */
export function FaqGroup({ id, title, items }: { id: string; title: string; items: FaqItem[] }) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="scroll-mt-24">
      <h2 id={`${id}-titulo`} className="titulo text-titulo-s">{title}</h2>
      <div className="mt-4 border-t border-hueso">
        {items.map((item) => (
          <details key={item.id} id={item.id} className="group scroll-mt-24 border-b border-linea">
            <summary className={cn("flex cursor-pointer list-none items-start justify-between gap-4 py-4 text-nombre tracking-[-0.02em] text-hueso [&::-webkit-details-marker]:hidden", focusRing)}>
              <span className="min-w-0">{item.question}</span>
              <ChevronDown aria-hidden="true" className="mt-1 size-5 shrink-0 stroke-[1.6] text-tabaco transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <div className="grid max-w-[62ch] gap-3 pb-5 text-arena [&_strong]:font-normal [&_strong]:text-hueso">{item.answer}</div>
          </details>
        ))}
      </div>
    </section>
  );
}

/** Abre la pregunta del ancla al cargar y al cambiar el hash. */
export function OpenFaqFromHash() {
  useEffect(() => {
    const open = () => {
      const target = decodeURIComponent(location.hash.slice(1));
      const node = target ? document.getElementById(target) : null;
      if (node instanceof HTMLDetailsElement) { node.open = true; node.scrollIntoView({ block: "start" }); }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return null;
}
