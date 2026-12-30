"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { HeroCover } from "@/components/home/hero-cover";
import { useAutoAdvance } from "@/components/home-mobile/use-auto-advance";
import { focusRing } from "@/components/ui/styles";
import { formatMxn } from "@/lib/listing-display";
import type { HeroSlide } from "@/lib/home-picks";
import { cn } from "@/lib/utils";

export const HERO_INTERVAL_MS = 6000;
const arrow = cn("absolute top-1/2 z-10 grid size-12 -translate-y-1/2 place-items-center rounded-full border border-hueso/20 bg-noche/70 text-hueso vidrio",
  "opacity-0 transition-opacity duration-200 group-hover/hero:opacity-100 focus-visible:opacity-100", focusRing);

/**
 * Hero de la home: un auto distinto por slide (ver heroSlides), con su portada, etiqueta, título, precio y ciudad.
 * Sin galería: cada slide es una sola foto y abre la ficha.
 *
 * Pista con scroll-snap: en móvil se desliza con el dedo; en escritorio, flechas. Avanza sola cada 6 s
 * (useAutoAdvance): se pausa al tocarla, con el puntero encima, con el foco dentro, fuera de pantalla
 * o con la pestaña oculta, y no avanza con movimiento reducido. Indicadores de posición abajo.
 *
 * LCP: solo la primera portada lleva prioridad (HeroCover); las demás se cargan diferidas.
 * Escritorio y móvil se renderizan juntos y uno queda en display:none: `para` decide cuál portada se descarga.
 */
export function HeroCarousel({ slides, para }: { slides: HeroSlide[]; para: "escritorio" | "movil" }) {
  const track = useRef<HTMLUListElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const count = slides.length;
  useAutoAdvance(track, count, HERO_INTERVAL_MS, area);
  if (!count) return null;
  const desktop = para === "escritorio";

  const onScroll = () => {
    const list = track.current;
    if (list?.clientWidth) setActive(Math.round(list.scrollLeft / list.clientWidth));
  };
  const goTo = (index: number) => {
    const list = track.current;
    if (!list) return;
    const target = (index + count) % count;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.scrollTo({ left: target * list.clientWidth, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <section aria-roledescription="carrusel" aria-label="Autos en portada" data-nivel="semana" data-hero={para}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") { event.preventDefault(); goTo(active - 1); }
        if (event.key === "ArrowRight") { event.preventDefault(); goTo(active + 1); }
      }}
      className={cn("bg-[var(--section-bg)]", desktop ? "pt-6" : "-mt-16")}>
      <div className={cn(desktop && "mx-auto max-w-7xl px-8")}>
        <div ref={area} className="group/hero relative">
          <ul ref={track} onScroll={onScroll}
            className={cn("sin-barra flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain bg-grafito",
              desktop ? "h-[clamp(22rem,calc(100svh-18rem),36rem)] rounded-[0.875rem]" : "h-[clamp(26rem,70svh,38rem)]")}>
            {slides.map(({ listing, label }, index) => {
              const cover = listing.photos.find((photo) => photo.url)?.url ?? null;
              const name = listing.modelName ?? listing.title;
              const alt = [listing.year, listing.brandName, name].filter(Boolean).join(" ");
              const isActive = index === active;
              return (
                <li key={listing.id} data-hero-slide={listing.id} aria-roledescription="diapositiva" aria-label={`${index + 1} de ${count}`}
                  aria-hidden={!isActive} inert={!isActive}
                  className="relative h-full w-full flex-none snap-start snap-always">
                  <Link href={`/autos/${listing.id}`} aria-label={`Ver el anuncio: ${alt}`}
                    className={cn("group/slide absolute inset-0 block", focusRing, "focus-visible:-outline-offset-4")}>
                    {cover
                      ? (index === 0 ? <HeroCover src={cover} alt="" para={para} />
                        : <Image src={cover} alt="" fill loading="lazy" unoptimized sizes={desktop ? "80rem" : "100vw"} className="object-cover" />)
                      : <span className="etiqueta absolute inset-0 grid place-items-center text-meta text-arena">Fotografía pendiente</span>}
                    {!desktop ? <span aria-hidden="true" className="absolute inset-x-0 top-0 h-32 bg-linear-to-b from-noche/55 to-transparent" /> : null}
                    <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-noche/90 via-noche/45 to-transparent" />
                    <div className={cn("absolute flex flex-wrap items-end justify-between gap-x-6 gap-y-3", desktop ? "inset-x-8 bottom-7" : "inset-x-5 bottom-11")}>
                      <div className="min-w-0">
                        {label ? <p className={cn("badge", label === "Auto de la semana" && "[--punto:var(--color-acento)]")}>{label}</p> : null}
                        {listing.brandName ? <p className={cn("text-acento", desktop ? "mt-3 text-guia" : "mt-2.5 text-[0.9375rem]")}>{listing.brandName}</p> : null}
                        <h2 className={cn("titulo text-balance text-hueso wrap-break-word",
                          desktop ? "text-[clamp(3.25rem,5vw,4.5rem)] leading-[0.95] font-light tracking-[-0.05em]" : "text-[clamp(2.5rem,13vw,3.5rem)] leading-[0.9] tracking-[-0.06em]")}>
                          {name}{listing.year ? <span className="acento-serif ml-2.5 text-[0.5em] tracking-normal text-arena">{listing.year}</span> : null}
                        </h2>
                      </div>
                      <div className="text-right">
                        <p className={cn("precio text-hueso", desktop ? "text-[1.625rem] font-light" : "text-[1.375rem]")}>{formatMxn(listing.priceMxn)}</p>
                        {listing.city ? <p className="etiqueta text-meta text-arena">{listing.city}</p> : null}
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
          {desktop && count > 1 ? (
            <>
              <button type="button" aria-label="Auto anterior" onClick={() => goTo(active - 1)} className={cn(arrow, "left-4")}><ChevronLeft className="size-5" /></button>
              <button type="button" aria-label="Siguiente auto" onClick={() => goTo(active + 1)} className={cn(arrow, "right-4")}><ChevronRight className="size-5" /></button>
            </>
          ) : null}
          {count > 1 ? (
            <div role="group" aria-label="Elegir auto"
              className={cn("flex gap-2", desktop ? "pt-4" : "absolute inset-x-5 bottom-4")}>
              {slides.map(({ listing }, index) => (
                <button key={listing.id} type="button" aria-label={`Ver auto ${index + 1} de ${count}`} aria-current={index === active ? "true" : undefined}
                  onClick={() => goTo(index)} className={cn("group/raya flex h-6 flex-1 items-center", focusRing)}>
                  <span className={cn("block h-0.5 w-full rounded-full transition-colors", index === active ? "bg-acento" : "bg-hueso/25 group-hover/raya:bg-hueso/45")} />
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
