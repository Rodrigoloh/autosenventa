"use client";

import Image from "next/image";
import { HeroCover } from "@/components/home/hero-cover";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { focusRing } from "@/components/ui/styles";
import { formatMxn } from "@/lib/listing-display";
import { powertrainFacts } from "@/lib/listing-facts";
import type { PublicListingSummary } from "@/lib/public-marketplace";
import { cn } from "@/lib/utils";

export const HERO_INTERVAL_MS = 6000;
const arrow = cn("absolute top-1/2 z-10 grid size-12 -translate-y-1/2 place-items-center rounded-full border border-hueso/20 bg-noche/70 text-hueso vidrio",
  "opacity-0 transition-opacity duration-200 group-hover/hero:opacity-100 focus-visible:opacity-100", focusRing);

/** El mosaico necesita tres fotos distintas. */
const mosaic = (listing: PublicListingSummary) => listing.photos.filter((photo) => photo.url).length >= 3;

/** Después del precio: motor · transmisión · km · ciudad. Lo que falte se omite. */
function facts(listing: PublicListingSummary) {
  return [
    ...powertrainFacts(listing),
    listing.mileageKm === null ? null : `${new Intl.NumberFormat("es-MX").format(listing.mileageKm)} km`,
    listing.city,
  ].filter((value): value is string => Boolean(value));
}

/**
 * Hero de escritorio: foto grande con el nombre encima (abajo a la izquierda, degradado solo en el tercio
 * inferior) y dos fotos pequeñas a un lado, del mismo anuncio. Debajo, la franja de datos y 5 rayitas de progreso.
 *
 * Avanza cada 6 s con un fundido de 500 ms (también con movimiento reducido: no hay desplazamiento).
 * Usar las flechas o las rayitas detiene el avance automático: ese es el mecanismo de pausa.
 * También se pausa fuera de pantalla y con la pestaña oculta.
 */
export function HeroRotator({ weekly, premium, badge = "Destacado", fillIds = [] }: {
  weekly: PublicListingSummary | null; premium: PublicListingSummary[]; badge?: "Destacado" | null; fillIds?: string[];
}) {
  const slides = [...(weekly ? [{ listing: weekly, weekly: true }] : []), ...premium.map((listing) => ({ listing, weekly: false }))];
  const [active, setActive] = useState(0);
  const [stopped, setStopped] = useState(false);
  const [running, setRunning] = useState(false);
  const section = useRef<HTMLElement>(null);
  const count = slides.length;
  const go = useCallback((step: number) => setActive((current) => (current + step + count) % count), [count]);
  const pick = (index: number) => { setStopped(true); setActive(index); };
  const step = (delta: number) => { setStopped(true); go(delta); };

  // Visible y con la pestaña al frente: corre. Si no, se detiene sin perder el auto actual.
  useEffect(() => {
    const node = section.current;
    if (!node || count < 2 || stopped) return;
    let visible = false;
    const update = () => setRunning(visible && document.visibilityState === "visible");
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }, { threshold: 0.4 });
    observer.observe(node);
    document.addEventListener("visibilitychange", update);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", update); setRunning(false); };
  }, [count, stopped]);

  // El temporizador se reinicia con cada auto, así la rayita y el cambio van juntos.
  useEffect(() => {
    if (!running || stopped) return;
    const timer = setTimeout(() => go(1), HERO_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [active, running, stopped, go]);

  if (!count) return null;
  const autoplay = running && !stopped;
  return (
    <section ref={section} aria-roledescription="carrusel" aria-label="Auto de la semana y premium" data-nivel="semana"
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") { event.preventDefault(); step(-1); }
        if (event.key === "ArrowRight") { event.preventDefault(); step(1); }
      }}
      className="bg-[var(--section-bg)] pt-6">
      <div className="mx-auto max-w-7xl px-8">
        <div className="group/hero relative grid">
          {slides.map(({ listing, weekly: isWeekly }, index) => {
            const photos = listing.photos.filter((photo) => photo.url).slice(0, 3);
            const isActive = index === active;
            const href = `/autos/${listing.id}`;
            const model = listing.modelName ?? listing.title;
            return (
              <div key={listing.id} data-listing-id={isActive ? listing.id : undefined} aria-roledescription="diapositiva" aria-label={`${index + 1} de ${count}`}
                inert={!isActive} aria-hidden={!isActive}
                className={cn("[grid-area:1/1] transition-[opacity,visibility] duration-500 ease-out", isActive ? "visible opacity-100" : "invisible opacity-0")}>
                {/* Con 3 fotos o más, mosaico; con menos, la principal ocupa todo el ancho (sin huecos ni fotos repetidas). */}
                <div className={cn("grid h-[clamp(20rem,calc(100svh-24rem),32rem)] gap-1.5", mosaic(listing) ? "grid-cols-[minmax(0,2fr)_minmax(0,1fr)] grid-rows-2" : "grid-cols-1")}>
                  <Link href={href} tabIndex={-1} aria-hidden="true" className={cn("relative overflow-hidden bg-grafito", mosaic(listing) ? "row-span-2 rounded-l-[0.875rem]" : "rounded-[0.875rem]")}>
                    {photos[0]?.url
                      ? (index === 0 ? <HeroCover src={photos[0].url} alt="" para="escritorio" /> : <Image src={photos[0].url} alt="" fill loading="lazy" unoptimized sizes="60vw" className="object-cover" />)
                      : <span className="etiqueta absolute inset-0 grid place-items-center text-meta text-arena">Fotografía pendiente</span>}
                    {/* Degradado solo en el tercio inferior: el texto no tapa más que eso. */}
                    <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-noche/85 to-transparent" />
                  </Link>
                  {(mosaic(listing) ? [1, 2] : []).map((slot) => (
                    <Link key={slot} href={href} tabIndex={-1} aria-hidden="true"
                      className={cn("relative overflow-hidden bg-grafito", slot === 1 ? "rounded-tr-[0.875rem]" : "rounded-br-[0.875rem]")}>
                      {photos[slot]?.url ? <Image src={photos[slot].url!} alt="" fill unoptimized sizes="30vw" className="object-cover" /> : null}
                    </Link>
                  ))}
                </div>
                {/* Nombre sobre la foto principal, abajo a la izquierda. */}
                <div className={cn("pointer-events-none absolute bottom-[calc(4.75rem+1.75rem)] left-7", mosaic(listing) ? "max-w-[calc(66%-3.5rem)]" : "max-w-[calc(100%-3.5rem)]")}>
                  {isWeekly
                    ? <p className="badge [--punto:var(--color-acento)]">Auto de la semana</p>
                    : badge && !fillIds.includes(listing.id) ? <p className="badge">{badge}</p> : null}
                  {listing.brandName ? <p className="mt-3 text-guia text-acento">{listing.brandName}</p> : null}
                  <h2 className="titulo text-[clamp(3.5rem,5vw,4.5rem)] leading-[0.95] font-light tracking-[-0.05em] text-balance text-hueso">
                    {model}{listing.year ? <span className="acento-serif ml-3 text-[0.5em] tracking-normal text-arena">{listing.year}</span> : null}
                  </h2>
                </div>
                {/* Franja de datos. */}
                <div className="flex h-[4.75rem] items-center gap-x-6 border-b border-linea">
                  <p className="precio text-[1.625rem] font-light">{formatMxn(listing.priceMxn)}</p>
                  {facts(listing).map((fact) => <p key={fact} className="etiqueta text-meta text-arena">{fact}</p>)}
                  <Link href={href} className={cn(buttonVariants(), "ml-auto")}>
                    Ver el anuncio <ArrowRight aria-hidden="true" />
                  </Link>
                </div>
              </div>
            );
          })}
          {count > 1 ? (
            <>
              {/* Flechas en los bordes de la foto principal. */}
              <div className={cn("pointer-events-none relative h-[clamp(20rem,calc(100svh-24rem),32rem)] [grid-area:1/1] [&>*]:pointer-events-auto", mosaic(slides[active].listing) ? "w-[calc((100%-0.375rem)*2/3)]" : "w-full")}>
                <button type="button" aria-label="Auto anterior" onClick={() => step(-1)} className={cn(arrow, "left-4")}><ChevronLeft className="size-5" /></button>
                <button type="button" aria-label="Siguiente auto" onClick={() => step(1)} className={cn(arrow, "right-4")}><ChevronRight className="size-5" /></button>
              </div>
            </>
          ) : null}
        </div>
        {count > 1 ? (
          <div role="group" aria-label="Elegir auto" className="flex gap-2 pt-4">
            {slides.map(({ listing }, index) => (
              <button key={listing.id} type="button" aria-label={`Ver auto ${index + 1} de ${count}`} aria-current={index === active ? "true" : undefined}
                onClick={() => pick(index)} className={cn("group/raya flex h-6 flex-1 items-center", focusRing)}>
                <span className="relative block h-0.5 w-full overflow-hidden rounded-full bg-hueso/15 group-hover/raya:bg-hueso/30">
                  {index === active
                    ? <span key={`${active}-${autoplay}`} className={cn("absolute inset-y-0 left-0 rounded-full bg-acento", autoplay ? "animate-[llenar_6s_linear_forwards]" : "w-full")} />
                    : index < active ? <span className="absolute inset-0 rounded-full bg-hueso/40" /> : null}
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
