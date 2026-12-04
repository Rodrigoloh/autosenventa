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
 * Nivel 2 (verde). Carrusel con scroll-snap: la tarjeta activa va elevada y la siguiente
 * se asoma al 92 % y atenuada. El índice sale del scroll, así que sigue al dedo sin JS de arrastre.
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
    <section aria-labelledby="destacados-titulo" data-nivel="destacados"
      className="bg-[linear-gradient(180deg,var(--color-nivel-semana)_0px,var(--section-bg)_5.625rem)] pt-8 pb-16">
      <div className="flex items-baseline justify-between px-5 pb-5">
        <h2 id="destacados-titulo" className="titulo text-titulo-s">Destacados</h2>
        <p className="etiqueta text-[0.625rem] text-[var(--section-accent)]" aria-live="polite">
          <span className="sr-only">Auto </span>{pad(active + 1)} <span className="text-tabaco">/ {pad(listings.length)}</span>
        </p>
      </div>
      <ul ref={track} onScroll={onScroll} className="sin-barra flex snap-x snap-mandatory items-center gap-3 overflow-x-auto scroll-px-5 px-5">
        {listings.map((listing, index) => {
          const cover = listing.photos[0];
          const name = [listing.brandName, listing.modelName].filter(Boolean).join(" ") || listing.title;
          const chips = [listing.transmission, listing.mileageKm === null ? null : `${new Intl.NumberFormat("es-MX").format(listing.mileageKm)} km`, listing.city].filter(Boolean);
          const isActive = index === active;
          return (
            <li key={listing.id} data-listing-id={listing.id}
              className={cn("w-[min(18.75rem,78vw)] flex-none snap-start transition-[opacity,scale] duration-300 ease-out origin-left", !isActive && "scale-[0.92] opacity-50")}>
              <Link href={`/autos/${listing.id}`} onFocus={() => setActive(index)}
                className={cn("block overflow-hidden rounded-[1.25rem] border bg-[#24282b]", focusRing,
                  isActive ? "border-[color-mix(in_srgb,var(--section-accent)_28%,transparent)] shadow-[0_24px_48px_rgb(0_0_0/0.5)]" : "border-transparent")}>
                <div className="relative aspect-[300/340] bg-[#2e3337]">
                  {cover?.url ? <Image src={cover.url} alt="" fill unoptimized sizes="300px" className="object-cover" /> : null}
                  {listing.isFeatured ? <span className="etiqueta absolute top-3.5 left-3.5 inline-flex h-6.5 items-center rounded-full bg-[var(--section-accent)] px-2.5 text-[0.625rem] text-[var(--section-on-accent)]">Destacado</span> : null}
                </div>
                <div className="px-4.5 pt-4 pb-4.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="min-w-0 truncate text-xl tracking-[-0.02em]">{name}</h3>
                    <p className="precio shrink-0 text-[1.0625rem] font-normal">{formatMxn(listing.priceMxn)}</p>
                  </div>
                  {listing.year ? <p className="acento-serif text-[1.0625rem] text-[#9aa39f]">{listing.year}</p> : null}
                  {chips.length ? <ul className="mt-3 flex flex-wrap gap-1.5">{chips.map((chip) => (
                    <li key={chip} className="etiqueta inline-flex h-6.5 items-center rounded-full border border-[#3a4140] px-2.5 text-[0.625rem] text-[#c9cfcc]">{chip}</li>
                  ))}</ul> : null}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      <div aria-hidden="true" className="mx-5 mt-6 h-0.5 rounded-full bg-[#2e3337]">
        <div className="h-full rounded-full bg-[var(--section-accent)] transition-[width] duration-300" style={{ width: `${((active + 1) / listings.length) * 100}%` }} />
      </div>
    </section>
  );
}
