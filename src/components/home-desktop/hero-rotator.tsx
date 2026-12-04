"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import { formatMxn } from "@/lib/listing-display";
import type { PublicListingSummary } from "@/lib/public-marketplace";
import { cn } from "@/lib/utils";

const INTERVAL_MS = 6000;
const control = cn("grid size-10 place-items-center rounded-full border border-hueso/16 text-hueso transition-colors hover:border-hueso/50", focusRing);

/**
 * Hero de escritorio (formato Cafe-Inicio): foto grande y dos pequeñas apiladas del mismo anuncio,
 * con la franja de datos debajo. Rota auto de la semana + 4 premium: fundido de 500 ms cada 6 s.
 *
 * Con movimiento reducido sigue avanzando (solo es un fundido de opacidad, sin desplazamiento);
 * el botón de pausa es el control. También se pausa con hover o foco sobre los controles (no sobre todo el hero:
 * en una laptop el cursor casi siempre está encima), fuera de pantalla y con la pestaña oculta.
 */
export function HeroRotator({ weekly, premium }: { weekly: PublicListingSummary | null; premium: PublicListingSummary[] }) {
  const slides = [...(weekly ? [{ listing: weekly, weekly: true }] : []), ...premium.map((listing) => ({ listing, weekly: false }))];
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const section = useRef<HTMLElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const count = slides.length;
  const go = useCallback((step: number) => setActive((current) => (current + step + count) % count), [count]);

  useEffect(() => {
    const node = section.current;
    const bar = controls.current;
    if (!node || !bar || count < 2 || paused) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let visible = false, hovered = false, focused = false;
    const stop = () => { clearTimeout(timer); timer = undefined; };
    const schedule = () => {
      stop();
      if (visible && !hovered && !focused && document.visibilityState === "visible") {
        timer = setTimeout(() => { go(1); schedule(); }, INTERVAL_MS);
      }
    };
    const set = (update: () => void) => () => { update(); schedule(); };
    const handlers: Array<[string, () => void]> = [
      ["pointerover", set(() => { hovered = true; })], ["pointerleave", set(() => { hovered = false; })],
      ["focusin", set(() => { focused = true; })],
      ["focusout", set(() => { focused = bar.contains(document.activeElement); })],
    ];
    for (const [name, handler] of handlers) bar.addEventListener(name, handler);
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }, { threshold: 0.4 });
    observer.observe(node);
    document.addEventListener("visibilitychange", schedule);
    return () => {
      stop(); observer.disconnect();
      for (const [name, handler] of handlers) bar.removeEventListener(name, handler);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [count, go, paused]);

  if (!count) return null;
  return (
    <section ref={section} aria-roledescription="carrusel" aria-label="Auto de la semana y premium" data-nivel="semana"
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") { event.preventDefault(); go(-1); }
        if (event.key === "ArrowRight") { event.preventDefault(); go(1); }
      }}
      className="bg-[var(--section-bg)] pt-6">
      <div className="mx-auto max-w-7xl px-8">
        {/* Todas las diapositivas en la misma celda: el alto es el de la más alta y el fundido no mueve nada. */}
        <div className="grid">
          {slides.map(({ listing, weekly: isWeekly }, index) => {
            const photos = listing.photos.filter((photo) => photo.url).slice(0, 3);
            const name = [listing.brandName, listing.modelName].filter(Boolean).join(" ") || listing.title;
            const isActive = index === active;
            const href = `/autos/${listing.id}`;
            return (
              <div key={listing.id} data-listing-id={isActive ? listing.id : undefined} aria-roledescription="diapositiva" aria-label={`${index + 1} de ${count}`}
                inert={!isActive} aria-hidden={!isActive}
                className={cn("[grid-area:1/1] transition-[opacity,visibility] duration-500 ease-out", isActive ? "visible opacity-100" : "invisible opacity-0")}>
                <Link href={href} tabIndex={-1} aria-hidden="true"
                  className="grid h-[clamp(20rem,calc(100svh-23rem),32rem)] grid-cols-[minmax(0,2fr)_minmax(0,1fr)] grid-rows-2 gap-1.5">
                  {[0, 1, 2].map((slot) => (
                    <span key={slot} className={cn("relative overflow-hidden bg-grafito", slot === 0 ? "row-span-2 rounded-l-[0.875rem]" : slot === 1 ? "rounded-tr-[0.875rem]" : "rounded-br-[0.875rem]")}>
                      {photos[slot]?.url
                        ? <Image src={photos[slot].url!} alt="" fill priority={index === 0 && slot === 0} unoptimized
                          sizes={slot === 0 ? "60vw" : "30vw"} className="object-cover" />
                        : slot === 0 ? <span className="etiqueta absolute inset-0 grid place-items-center text-meta text-arena">Fotografía pendiente</span> : null}
                    </span>
                  ))}
                </Link>
                {/* Franja de datos (Cafe-Inicio). Deja espacio a la derecha para los controles. */}
                <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2 border-b border-linea py-5 pr-60">
                  {isWeekly
                    ? <p className="antetitulo text-acento">Auto de la semana</p>
                    : <p className="etiqueta text-meta text-tabaco">Premium</p>}
                  <h2 className="min-w-0 flex-1 text-[1.625rem] tracking-[-0.02em]">
                    <Link href={href} className={cn("decoration-1 underline-offset-6 hover:underline", focusRing)}>{name}</Link>{" "}
                    {listing.year ? <span className="acento-serif text-arena">{listing.year}</span> : null}
                  </h2>
                  <p className="precio text-[1.625rem] font-light">{formatMxn(listing.priceMxn)}</p>
                  {listing.city ? <p className="etiqueta text-meta text-arena">{listing.city}</p> : null}
                  <Link href={href} className={cn("etiqueta inline-flex items-center gap-1.5 text-meta text-hueso hover:text-acento", focusRing)}>
                    Ver el anuncio <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            );
          })}
          {count > 1 ? (
            <div className="pointer-events-none relative z-10 flex items-end justify-end [grid-area:1/1]">
              <div ref={controls} className="pointer-events-auto flex h-[4.75rem] items-center gap-2">
                <button type="button" aria-label="Anterior" onClick={() => go(-1)} className={control}><ChevronLeft className="size-4.5" /></button>
                <p className="etiqueta min-w-14 text-center text-meta text-hueso tabular-nums" aria-live={paused ? "polite" : "off"}>
                  {active + 1} <span className="text-tabaco">/ {count}</span>
                </p>
                <button type="button" aria-label="Siguiente" onClick={() => go(1)} className={control}><ChevronRight className="size-4.5" /></button>
                <button type="button" aria-pressed={paused} aria-label={paused ? "Reanudar el carrusel" : "Pausar el carrusel"}
                  onClick={() => setPaused((value) => !value)} className={cn(control, "ml-2")}>
                  {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
