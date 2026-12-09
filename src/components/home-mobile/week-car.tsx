"use client";

import Image from "next/image";
import { HeroCover } from "@/components/home/hero-cover";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import { formatMxn } from "@/lib/listing-display";
import type { PublicListingSummary } from "@/lib/public-marketplace";
import { cn } from "@/lib/utils";
import { useAutoAdvance } from "./use-auto-advance";

/**
 * Nivel 01 (noche). Carrusel a sangre con las fotos del anuncio: pasa por debajo del encabezado,
 * se desliza con el dedo (scroll-snap) y avanza sola cada 5 s (ver useAutoAdvance). Se funde con el fondo.
 * Cada foto abre el anuncio.
 * La cita del dueño espera a BR-14; mientras tanto, la línea final lleva al anuncio.
 */
export function WeekCar({ listing, badge = "Auto de la semana" }: { listing: PublicListingSummary; badge?: "Auto de la semana" | "Destacado" | null }) {
  const photos = listing.photos.filter((photo) => photo.url);
  const track = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  useAutoAdvance(track, photos.length);
  const name = listing.modelName ?? listing.title;
  const facts = [listing.year, listing.city].filter(Boolean).join(" · ");
  const href = `/autos/${listing.id}`;
  const alt = [listing.year, listing.brandName, name].filter(Boolean).join(" ");
  const onScroll = () => {
    const list = track.current;
    if (list?.clientWidth) setActive(Math.round(list.scrollLeft / list.clientWidth));
  };

  return (
    <section aria-labelledby="semana-titulo" data-nivel="semana" data-listing-id={listing.id} className="-mt-16 bg-[var(--section-bg)]">
      <div className="relative h-[clamp(24rem,62svh,34rem)] bg-grafito">
        {photos.length ? (
          <ul ref={track} onScroll={onScroll} aria-label={`Fotografías de ${alt}`}
            className="sin-barra flex size-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain">
            {photos.map((photo, index) => (
              <li key={photo.id} className="relative h-full w-full flex-none snap-start snap-always">
                <Link href={href} tabIndex={index ? -1 : undefined} aria-label={index ? undefined : `Ver el anuncio: ${alt}`}
                  className={cn("absolute inset-0", focusRing, "focus-visible:-outline-offset-4")}>
                  {index === 0 ? <HeroCover src={photo.url!} alt={alt} para="movil" /> : <Image src={photo.url!} alt="" fill loading="lazy" unoptimized sizes="100vw" className="object-cover" />}
                </Link>
              </li>
            ))}
          </ul>
        ) : <span className="etiqueta absolute inset-0 grid place-items-center text-meta text-arena">Fotografía pendiente</span>}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-linear-to-b from-noche/55 to-transparent" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-30 bg-linear-to-t from-[var(--section-bg)] to-transparent" />
        <div className="pointer-events-none absolute inset-x-5 bottom-5.5 flex items-baseline justify-between gap-4">
          {badge ? <p className={cn("badge", badge === "Auto de la semana" && "[--punto:var(--color-acento)]")}>{badge}</p> : <span />}
          {photos.length > 1 ? (
            <p className="etiqueta text-[0.625rem] text-hueso tabular-nums" aria-live="polite">
              <span className="sr-only">Foto </span>{active + 1} <span className="text-tabaco">/ {photos.length}</span>
            </p>
          ) : null}
        </div>
      </div>
      <Link href={href} className={cn("group block px-5 pt-4 pb-14", focusRing, "focus-visible:-outline-offset-4")}>
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            {listing.brandName ? <p className="text-[0.9375rem] text-acento">{listing.brandName}</p> : null}
            <h2 id="semana-titulo" className="titulo text-[clamp(2.75rem,16vw,4rem)] leading-[0.9] tracking-[-0.06em] text-balance wrap-break-word">{name}</h2>
          </div>
          <div className="pb-1.5 text-right">
            <p className="precio text-[1.375rem]">{formatMxn(listing.priceMxn)}</p>
            {facts ? <p className="etiqueta text-meta text-tabaco">{facts}</p> : null}
          </div>
        </div>
        <div aria-hidden="true" className="mt-4.5 mb-3.5 h-px bg-linea" />
        <p className="flex items-center justify-between text-cuerpo text-arena group-hover:text-hueso">
          Ver el anuncio
          <ArrowRight className="size-4.5 stroke-[1.6] text-acento" aria-hidden="true" />
        </p>
      </Link>
    </section>
  );
}
