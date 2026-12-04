"use client";

import { Fragment, useCallback, useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import type { PublicListingSummary } from "@/lib/public-marketplace";
import { cn } from "@/lib/utils";
import { ListingTile } from "./listing-tile";

const GAP = 20;
const arrow = cn("absolute top-[38%] z-10 grid size-12 -translate-y-1/2 place-items-center rounded-full border border-hueso/20 bg-noche/80 text-hueso vidrio",
  "opacity-0 transition-opacity duration-200 group-hover/fila:opacity-100 focus-visible:opacity-100", focusRing);

/**
 * Destacados de escritorio: una fila con scroll-snap en loop infinito. La lista va tres veces y la pista
 * vive en la copia del medio: al acercarse a una orilla salta, sin animación, a la posición equivalente.
 * Después del último viene el primero, con las flechas y al deslizar. Solo la copia del medio se anuncia
 * y recibe foco; las otras dos son decorativas.
 */
export function FeaturedRow({ listings }: { listings: PublicListingSummary[] }) {
  const track = useRef<HTMLUListElement>(null);
  const loop = listings.length > 1;
  const setWidth = () => {
    const list = track.current;
    const card = list?.querySelector("li");
    return card ? listings.length * (card.offsetWidth + GAP) : 0;
  };
  const recenter = useCallback(() => {
    const list = track.current;
    const width = setWidth();
    if (!list || !width || !loop) return;
    if (list.scrollLeft < width * 0.5) list.scrollLeft += width;
    else if (list.scrollLeft > width * 1.5) list.scrollLeft -= width;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loop, listings.length]);

  useEffect(() => {
    const list = track.current;
    if (!list || !loop) return;
    const frame = requestAnimationFrame(() => { list.scrollLeft = setWidth(); });
    // Recentrar al terminar cada desplazamiento (dedo, rueda o flechas).
    let idle: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => { clearTimeout(idle); idle = setTimeout(recenter, 120); };
    list.addEventListener("scroll", onScroll, { passive: true });
    const onResize = () => { list.scrollLeft = setWidth(); };
    window.addEventListener("resize", onResize);
    return () => { cancelAnimationFrame(frame); clearTimeout(idle); list.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onResize); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loop, recenter]);

  const move = (direction: 1 | -1) => {
    const list = track.current;
    const card = list?.querySelector("li");
    if (!list || !card) return;
    recenter();
    list.scrollBy({ left: direction * (card.offsetWidth + GAP), behavior: "smooth" });
  };
  const copies = loop ? [0, 1, 2] : [1];

  return (
    <section aria-labelledby="destacados-escritorio" data-nivel="seleccion"
      className="bg-[linear-gradient(180deg,var(--color-nivel-semana)_0px,var(--section-bg)_10rem)] pt-14 pb-16">
      <div className="mx-auto max-w-7xl px-8">
        <p className="antetitulo pb-2.5 text-acento">02 · Selección</p>
        <h2 id="destacados-escritorio" className="titulo mb-7 text-titulo-s">Destacados</h2>
      </div>
      <div className="group/fila relative mx-auto max-w-7xl">
        {loop ? <>
          <button type="button" aria-label="Destacados anteriores" onClick={() => move(-1)} className={cn(arrow, "left-3")}><ChevronLeft className="size-5" /></button>
          <button type="button" aria-label="Más destacados" onClick={() => move(1)} className={cn(arrow, "right-3")}><ChevronRight className="size-5" /></button>
        </> : null}
        {/* 3,3 tarjetas visibles: la cuarta asoma. */}
        <ul ref={track} className="sin-barra flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-8 px-8">
          {copies.map((copy) => (
            <Fragment key={copy}>
              {listings.map((listing) => (
                <li key={`${copy}-${listing.id}`} data-listing-id={copy === 1 ? listing.id : undefined}
                  aria-hidden={copy === 1 ? undefined : true} inert={copy !== 1 ? true : undefined}
                  className="w-[calc((100%-3.75rem)/3.3)] min-w-[17rem] flex-none snap-start">
                  <ListingTile listing={listing} />
                </li>
              ))}
            </Fragment>
          ))}
        </ul>
      </div>
    </section>
  );
}
