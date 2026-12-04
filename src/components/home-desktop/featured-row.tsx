"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import { formatMxn } from "@/lib/listing-display";
import type { PublicListingSummary } from "@/lib/public-marketplace";
import { cn } from "@/lib/utils";

const arrow = cn("absolute top-[38%] z-10 grid size-12 -translate-y-1/2 place-items-center rounded-full border border-hueso/20 bg-noche/80 text-hueso vidrio",
  "opacity-0 transition-opacity duration-200 group-hover/fila:opacity-100 focus-visible:opacity-100 disabled:pointer-events-none disabled:!opacity-0", focusRing);

/**
 * Destacados de escritorio: una sola fila con scroll-snap y la siguiente tarjeta asomando.
 * Las flechas aparecen al pasar el cursor (o con foco) y se desactivan en los extremos.
 */
export function FeaturedRow({ listings }: { listings: PublicListingSummary[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const measure = useCallback(() => {
    const list = track.current;
    if (!list) return;
    setEdges({ start: list.scrollLeft <= 2, end: list.scrollLeft + list.clientWidth >= list.scrollWidth - 2 });
  }, []);
  useEffect(() => {
    const frame = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", measure); };
  }, [measure]);
  const move = (direction: 1 | -1) => {
    const list = track.current;
    const card = list?.querySelector("li");
    if (!list || !card) return;
    list.scrollBy({ left: direction * (card.offsetWidth + 20), behavior: "smooth" });
  };

  return (
    <section aria-labelledby="destacados-escritorio" data-nivel="seleccion"
      className="bg-[linear-gradient(180deg,var(--color-nivel-semana)_0px,var(--section-bg)_10rem)] pt-14 pb-16">
      <div className="mx-auto max-w-7xl px-8">
        <p className="antetitulo pb-2.5 text-acento">02 · Selección</p>
        <div className="mb-7 flex items-end justify-between gap-4">
          <h2 id="destacados-escritorio" className="titulo text-titulo-s">Destacados</h2>
          <Link href="/autos" className={cn("text-nota text-arena hover:text-hueso", focusRing)}>Ver todo el inventario</Link>
        </div>
      </div>
      <div className="group/fila relative mx-auto max-w-7xl">
        <button type="button" aria-label="Destacados anteriores" disabled={edges.start} onClick={() => move(-1)} className={cn(arrow, "left-3")}><ChevronLeft className="size-5" /></button>
        <button type="button" aria-label="Más destacados" disabled={edges.end} onClick={() => move(1)} className={cn(arrow, "right-3")}><ChevronRight className="size-5" /></button>
        {/* 3,3 tarjetas visibles: la cuarta asoma. */}
        <ul ref={track} onScroll={measure} className="sin-barra flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-8 px-8">
          {listings.map((listing) => {
            const cover = listing.photos.find((photo) => photo.url);
            const name = [listing.brandName, listing.modelName].filter(Boolean).join(" ") || listing.title;
            return (
              <li key={listing.id} data-listing-id={listing.id} className="w-[calc((100%-3.75rem)/3.3)] min-w-[17rem] flex-none snap-start">
                <Link href={`/autos/${listing.id}`}
                  className={cn("group block overflow-hidden rounded-[1.25rem] border border-hueso/7 bg-tarjeta transition-colors hover:border-hueso/16", focusRing)}>
                  <div className="relative aspect-[4/3] bg-grafito">
                    {cover?.url ? <Image src={cover.url} alt="" fill unoptimized sizes="30vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.02]" /> : null}
                  </div>
                  <div className="px-5 pt-4 pb-5">
                    <h3 className="line-clamp-2 text-xl leading-[1.15] tracking-[-0.02em] text-balance">{name}</h3>
                    <div className="mt-1.5 flex items-baseline justify-between gap-3">
                      {listing.year ? <p className="acento-serif text-[1.0625rem] text-tabaco">{listing.year}</p> : <span />}
                      <p className="precio shrink-0 text-[1.0625rem] font-normal">{formatMxn(listing.priceMxn)}</p>
                    </div>
                    {listing.city ? <p className="etiqueta mt-3 text-[0.625rem] text-arena">{listing.city}</p> : null}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
