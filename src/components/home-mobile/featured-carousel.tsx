"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { focusRing } from "@/components/ui/styles";
import { formatMxn } from "@/lib/listing-display";
import type { PublicListingSummary } from "@/lib/public-marketplace";
import { cn } from "@/lib/utils";

const pad = (value: number) => String(value).padStart(2, "0");

/**
 * Nivel 02 (selección). Carrusel con scroll-snap: la tarjeta activa va elevada con sombra neutra
 * y la siguiente se asoma al 92 % y atenuada. El índice sale del scroll, así que sigue al dedo.
 */
export function FeaturedCarousel({ listings }: { listings: PublicListingSummary[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const onScroll = () => {
    const list = track.current;
    const first = list?.children[0] as HTMLElement | undefined;
    if (!list || !first) return;
    const step = first.offsetWidth + 12;
    const atEnd = list.scrollLeft + list.clientWidth >= list.scrollWidth - 2;
    setActive(atEnd ? listings.length - 1 : Math.round(list.scrollLeft / step));
  };

  return (
    <section aria-labelledby="destacados-titulo" data-nivel="seleccion"
      className="bg-[linear-gradient(180deg,var(--color-nivel-semana)_0px,var(--section-bg)_10rem)] pt-8 pb-16">
      <p className="antetitulo px-5 pb-2.5 text-acento">02 · Selección</p>
      <div className="flex items-baseline justify-between px-5 pb-5">
        <h2 id="destacados-titulo" className="titulo text-titulo-s">Destacados</h2>
        <p className="etiqueta text-[0.625rem] text-hueso" aria-live="polite">
          <span className="sr-only">Auto </span>{pad(active + 1)} <span className="text-tabaco">/ {pad(listings.length)}</span>
        </p>
      </div>
      <ul ref={track} onScroll={onScroll} className="sin-barra flex snap-x snap-mandatory items-center gap-3 overflow-x-auto scroll-px-5 px-5">
        {listings.map((listing, index) => {
          const cover = listing.photos[0];
          const name = [listing.brandName, listing.modelName].filter(Boolean).join(" ") || listing.title;
          const chips = [listing.mileageKm === null ? null : `${new Intl.NumberFormat("es-MX").format(listing.mileageKm)} km`, listing.city].filter(Boolean);
          const isActive = index === active;
          return (
            <li key={listing.id} data-listing-id={listing.id}
              className={cn("w-[min(18.75rem,78vw)] flex-none snap-start origin-left transition-[opacity,scale] duration-300 ease-out", !isActive && "scale-[0.92] opacity-45")}>
              <Link href={`/autos/${listing.id}`} onFocus={() => setActive(index)}
                className={cn("block overflow-hidden rounded-[1.25rem] border border-hueso/7 bg-tarjeta", focusRing,
                  isActive && "shadow-[0_28px_56px_-20px_rgb(0_0_0/0.7)]")}>
                <div className="relative aspect-[300/340] bg-grafito">
                  {cover?.url ? <Image src={cover.url} alt="" fill unoptimized sizes="300px" className="object-cover" /> : null}
                </div>
                <div className="px-4.5 pt-4 pb-4.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="min-w-0 truncate text-xl tracking-[-0.02em]">{name}</h3>
                    <p className="precio shrink-0 text-[1.0625rem] font-normal">{formatMxn(listing.priceMxn)}</p>
                  </div>
                  {listing.year ? <p className="acento-serif text-[1.0625rem] text-tabaco">{listing.year}</p> : null}
                  {chips.length ? <ul className="mt-3 flex flex-wrap gap-1.5">{chips.map((chip) => (
                    <li key={chip} className="etiqueta inline-flex h-6.5 items-center rounded-full border border-hueso/12 px-2.5 text-[0.625rem] text-arena">{chip}</li>
                  ))}</ul> : null}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      <div aria-hidden="true" className="mx-5 mt-6 h-0.5 rounded-full bg-linea">
        <div className="h-full rounded-full bg-acento transition-[width] duration-300" style={{ width: `${((active + 1) / listings.length) * 100}%` }} />
      </div>
    </section>
  );
}
