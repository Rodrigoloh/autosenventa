"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import type { ExploreTab } from "@/components/home-mobile/explore-levels";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

const MAX_COLUMNS = 6;

/** Rango de presupuesto en números cortos: el protagonista de la tarjeta. */
const BUDGET_SHORT: Record<string, string> = {
  "under-250k": "<$250k", "250k-500k": "$250–500k", "500k-1m": "$500k–1M", "1m-2m": "$1–2M", "2m-plus": "$2M+",
};
/** Década en tipografía enorme. «Hasta 1979» incluye todo lo anterior, por eso «‹80s». */
const ERA_SHORT: Record<string, string> = {
  "through-1979": "‹80s", "1980s": "80s", "1990s": "90s", "2000s": "2000s", "2010-plus": "2010+",
};

/**
 * Tarjeta-categoría. Estilo: vertical 3:4 con la foto oscurecida y el nombre grande. Presupuesto: el rango
 * en números grandes con una foto tenue (4:3, para que la fila no crezca de más). Época: la década enorme con un auto de esa época detrás.
 * Hover: zoom leve de la foto (1.04) y raya naranja bajo el nombre. El conteo va en DM Mono.
 */
function CategoryCard({ tab, row }: { tab: ExploreTab["key"]; row: ExploreTab["rows"][number] }) {
  const big = tab === "presupuesto" ? BUDGET_SHORT[row.key] ?? row.label : tab === "epoca" ? ERA_SHORT[row.key] ?? row.label : null;
  const dim = tab === "estilo" ? "opacity-55" : tab === "presupuesto" ? "opacity-25" : "opacity-35";
  return (
    <Link href={row.href} aria-label={`${row.label}: ${row.count} ${row.count === 1 ? "auto" : "autos"}`}
      className={cn("group relative block overflow-hidden", tab === "estilo" ? "aspect-[3/4]" : "aspect-[4/3]", " rounded-[1rem] border border-hueso/7 bg-tarjeta transition-colors hover:border-hueso/20", focusRing)}>
      {row.photo ? <Image src={row.photo} alt="" fill unoptimized sizes="20vw" className={cn("object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]", dim)} /> : null}
      <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-noche/90 via-noche/30 to-transparent" />
      {big ? (
        <span aria-hidden="true" className={cn("titulo absolute inset-x-4 top-1/2 -translate-y-1/2 leading-none font-light tracking-[-0.05em] text-hueso",
          tab === "epoca" ? "text-[clamp(3rem,6vw,5.5rem)]" : "text-[clamp(1.75rem,3vw,2.75rem)]")}>{big}</span>
      ) : null}
      <span className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
        <span className="min-w-0">
          <span className={cn("block tracking-[-0.02em] text-hueso [overflow-wrap:anywhere]", big ? "text-nota text-arena" : "text-[1.625rem] leading-tight")}>{row.label}</span>
          <span aria-hidden="true" className="mt-1.5 block h-0.5 w-0 bg-acento transition-[width] duration-300 group-hover:w-8" />
        </span>
        <span aria-hidden="true" className="etiqueta shrink-0 text-meta text-arena">{row.count}</span>
      </span>
    </Link>
  );
}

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
          <ul id="explorar-escritorio-panel" role="tabpanel" aria-labelledby={`explorar-escritorio-tab-${current.key}`}
            className={cn("sin-barra mt-7 gap-4", current.rows.length <= MAX_COLUMNS ? "grid" : "flex snap-x snap-mandatory overflow-x-auto")}
            style={current.rows.length <= MAX_COLUMNS ? { gridTemplateColumns: `repeat(${current.rows.length}, minmax(0, 1fr))` } : undefined}>
            {current.rows.filter((row) => row.count > 0).map((row) => (
              <li key={row.key} className={current.rows.length > MAX_COLUMNS ? "w-[calc((100%-5rem)/6)] flex-none snap-start" : undefined}>
                <CategoryCard tab={current.key} row={row} />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
