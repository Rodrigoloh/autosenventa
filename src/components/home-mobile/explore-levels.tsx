"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, ChevronRight } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
import { ExploreImage } from "./explore-image";

/** `image`: la de public/home/explorar; `photo`: la de un anuncio de la categoría, respaldo si falta la imagen. */
export type ExploreRow = { key: string; label: string; count: number; href: string; image: string; photo: string | null };
export type ExploreTab = { key: "estilo" | "presupuesto" | "epoca"; label: string; rows: ExploreRow[] };

/**
 * Nivel 03 (inventario). Pestañas Estilo · Presupuesto · Época con filas-tarjeta y su conteo.
 * Los conteos llegan ya calculados (BR-17); las filas sin autos no se muestran.
 */
export function ExploreLevels({ tabs }: { tabs: ExploreTab[] }) {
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
    <section aria-labelledby="explorar-titulo" data-nivel="inventario"
      className="bg-[linear-gradient(180deg,var(--color-nivel-seleccion)_0px,var(--section-bg)_10rem)] ritmo-home px-5">
      <p className="antetitulo pb-2.5 text-acento">03 · Inventario</p>
      <h2 id="explorar-titulo" className="titulo mb-3.5 text-titulo-s">Explorar</h2>
      {current ? <>
        <div role="tablist" aria-label="Explorar por" className="inline-flex gap-0.5 rounded-full bg-tarjeta p-[3px]">
          {visible.map((tab, index) => (
            <button key={tab.key} ref={(node) => { buttons.current[index] = node; }} type="button" role="tab"
              id={`explorar-tab-${tab.key}`} aria-controls="explorar-panel" aria-selected={tab.key === current.key}
              tabIndex={tab.key === current.key ? 0 : -1} onClick={() => setSelected(tab.key)} onKeyDown={(event) => onKeyDown(event, index)}
              className={cn("h-[2.125rem] rounded-full px-3.5 text-nota", focusRing,
                tab.key === current.key ? "bg-hueso font-medium text-noche" : "text-tabaco hover:text-hueso")}>
              {tab.label}
            </button>
          ))}
        </div>
        <ul id="explorar-panel" role="tabpanel" aria-labelledby={`explorar-tab-${current.key}`} className="mt-4.5 flex flex-col gap-2">
          {current.rows.map((row) => (
            <li key={row.key}>
              <Link href={row.href}
                className={cn("group flex items-center gap-3.5 rounded-[0.875rem] border border-hueso/7 bg-tarjeta p-2.5 transition-colors hover:border-hueso/16", focusRing)}>
                <span className="relative size-15 flex-none overflow-hidden rounded-[0.625rem] bg-linea">
                  {/* Recorte cuadrado centrado de la imagen 4:3. */}
                  <ExploreImage src={row.image} fallback={row.photo} sizes="60px" />
                </span>
                <span className="min-w-0 flex-1 text-[1.375rem] font-light tracking-[-0.03em] [overflow-wrap:anywhere]">{row.label}</span>
                <span className="etiqueta text-[0.625rem] text-tabaco group-hover:text-hueso">
                  {row.count}<span className="sr-only"> {row.count === 1 ? "auto" : "autos"}</span>
                </span>
                <ChevronRight className="size-4 stroke-[1.6] text-tabaco group-hover:text-hueso" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </> : null}
      <Link href="/autos" className={cn("mt-5 flex h-[3.125rem] items-center justify-center gap-2 text-[0.9375rem] text-hueso underline-offset-6 hover:underline", focusRing)}>
        Ver todo el inventario <ArrowRight className="size-4 stroke-[1.6] text-acento" aria-hidden="true" />
      </Link>
    </section>
  );
}
