"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { ExploreTab } from "@/components/home-mobile/explore-levels";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

/**
 * Explorar en escritorio (nivel 03). Título y pestañas en una línea; debajo, cuadrícula de 4 columnas
 * de tarjetas-categoría: foto de un auto real de esa categoría, nombre y conteo (BR-17) en DM Mono.
 */
export function ExploreGrid({ tabs }: { tabs: ExploreTab[] }) {
  const visible = tabs.filter((tab) => tab.rows.length);
  const [selected, setSelected] = useState(visible[0]?.key);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const current = visible.find((tab) => tab.key === selected) ?? visible[0];
  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    const next = event.key === "ArrowRight" ? index + 1 : event.key === "ArrowLeft" ? index - 1
      : event.key === "Home" ? 0 : event.key === "End" ? visible.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    const target = (next + visible.length) % visible.length;
    setSelected(visible[target].key);
    buttons.current[target]?.focus();
  };

  return (
    <section aria-labelledby="explorar-escritorio-titulo" data-nivel="inventario"
      className="bg-[linear-gradient(180deg,var(--color-nivel-seleccion)_0px,var(--section-bg)_10rem)] py-16">
      <div className="mx-auto max-w-7xl px-8">
        <p className="antetitulo pb-2.5 text-acento">03 · Inventario</p>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <h2 id="explorar-escritorio-titulo" className="titulo text-titulo-s">Explorar</h2>
          {current ? (
            <div role="tablist" aria-label="Explorar por" className="inline-flex gap-0.5 rounded-full bg-tarjeta p-[3px]">
              {visible.map((tab, index) => (
                <button key={tab.key} ref={(node) => { buttons.current[index] = node; }} type="button" role="tab"
                  id={`explorar-escritorio-tab-${tab.key}`} aria-controls="explorar-escritorio-panel" aria-selected={tab.key === current.key}
                  tabIndex={tab.key === current.key ? 0 : -1} onClick={() => setSelected(tab.key)} onKeyDown={(event) => onKeyDown(event, index)}
                  className={cn("h-9 rounded-full px-4 text-nota", focusRing, tab.key === current.key ? "bg-hueso font-medium text-noche" : "text-tabaco hover:text-hueso")}>
                  {tab.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {current ? (
          <ul id="explorar-escritorio-panel" role="tabpanel" aria-labelledby={`explorar-escritorio-tab-${current.key}`} className="mt-7 grid grid-cols-4 gap-4">
            {current.rows.map((row) => (
              <li key={row.key}>
                <Link href={row.href}
                  className={cn("group block overflow-hidden rounded-[1rem] border border-hueso/7 bg-tarjeta transition-colors hover:border-hueso/20", focusRing)}>
                  <span className="relative block aspect-[16/10] bg-linea">
                    {row.photo ? <Image src={row.photo} alt="" fill unoptimized sizes="25vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" /> : null}
                  </span>
                  <span className="flex items-baseline justify-between gap-3 px-4 py-3.5">
                    <span className="min-w-0 text-[1.1875rem] tracking-[-0.02em] [overflow-wrap:anywhere]">{row.label}</span>
                    <span className="etiqueta shrink-0 text-meta text-tabaco group-hover:text-hueso">
                      {row.count}<span className="sr-only"> {row.count === 1 ? "auto" : "autos"}</span>
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        <Link href="/autos" className={cn("mt-7 inline-flex items-center gap-2 text-cuerpo text-arena hover:text-hueso", focusRing)}>
          Ver todo el inventario <ArrowRight className="size-4 stroke-[1.6] text-acento" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
