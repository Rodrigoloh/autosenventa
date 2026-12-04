"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import { formatMxn } from "@/lib/listing-display";
import type { PublicListingSummary } from "@/lib/public-marketplace";
import { cn } from "@/lib/utils";

const INTERVAL_MS = 6000;
const control = cn("grid size-11 place-items-center rounded-full border border-hueso/20 bg-noche/60 text-hueso vidrio transition-colors hover:border-hueso", focusRing);

/**
 * Hero de escritorio: 5 lugares a sangre. El primero es el auto de la semana; los demás, premium.
 * Crossfade de 500 ms cada 6 s. Se pausa con hover o foco, fuera de pantalla y con la pestaña oculta;
 * con movimiento reducido no avanza solo. Anterior/siguiente con botones y flechas del teclado.
 */
export function HeroRotator({ weekly, premium }: { weekly: PublicListingSummary | null; premium: PublicListingSummary[] }) {
  const slides = [...(weekly ? [{ listing: weekly, weekly: true }] : []), ...premium.map((listing) => ({ listing, weekly: false }))];
  const [active, setActive] = useState(0);
  const section = useRef<HTMLElement>(null);
  const count = slides.length;
  const go = useCallback((step: number) => setActive((current) => (current + step + count) % count), [count]);

  useEffect(() => {
    const node = section.current;
    if (!node || count < 2) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setTimeout> | undefined;
    let visible = false, hovered = false, focused = false;
    const stop = () => { clearTimeout(timer); timer = undefined; };
    const schedule = () => {
      stop();
      if (visible && !hovered && !focused && document.visibilityState === "visible" && !reduce.matches) {
        timer = setTimeout(() => { go(1); schedule(); }, INTERVAL_MS);
      }
    };
    const set = (update: () => void) => () => { update(); schedule(); };
    const handlers: Array<[string, () => void]> = [
      ["pointerover", set(() => { hovered = true; })], ["pointerleave", set(() => { hovered = false; })],
      ["focusin", set(() => { focused = true; })],
      ["focusout", set(() => { focused = node.contains(document.activeElement) && document.activeElement !== node; })],
    ];
    for (const [name, handler] of handlers) node.addEventListener(name, handler);
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }, { threshold: 0.4 });
    observer.observe(node);
    document.addEventListener("visibilitychange", schedule);
    reduce.addEventListener("change", schedule);
    return () => {
      stop(); observer.disconnect();
      for (const [name, handler] of handlers) node.removeEventListener(name, handler);
      document.removeEventListener("visibilitychange", schedule);
      reduce.removeEventListener("change", schedule);
    };
  }, [count, go]);

  if (!count) return null;
  return (
    <section ref={section} aria-roledescription="carrusel" aria-label="Autos de la semana y premium" data-nivel="semana"
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") { event.preventDefault(); go(-1); }
        if (event.key === "ArrowRight") { event.preventDefault(); go(1); }
      }}
      className="relative h-[clamp(32rem,calc(100svh-4.75rem),46rem)] overflow-hidden bg-[var(--section-bg)]">
      {slides.map(({ listing, weekly: isWeekly }, index) => {
        const cover = listing.photos.find((photo) => photo.url);
        const name = listing.modelName ?? listing.title;
        const isActive = index === active;
        const alt = [listing.year, listing.brandName, name].filter(Boolean).join(" ");
        return (
          <div key={listing.id} data-listing-id={listing.id} aria-roledescription="diapositiva" aria-label={`${index + 1} de ${count}`}
            inert={!isActive} aria-hidden={!isActive}
            className={cn("absolute inset-0 transition-[opacity,visibility] duration-500 ease-out", isActive ? "visible opacity-100" : "invisible opacity-0")}>
            {cover?.url
              ? <Image src={cover.url} alt={alt} fill priority={index === 0} unoptimized sizes="100vw" className="object-cover" />
              : <span className="etiqueta absolute inset-0 grid place-items-center text-meta text-arena">Fotografía pendiente</span>}
            <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(90deg,rgb(18_17_15/0.78)_0%,rgb(18_17_15/0.35)_42%,transparent_70%)]" />
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-56 bg-linear-to-t from-[var(--section-bg)] to-transparent" />
            <div className="absolute inset-x-0 bottom-0">
              <div className="mx-auto max-w-7xl px-8 pb-14">
                {isWeekly
                  ? <p className="antetitulo mb-4 text-acento">Auto de la semana</p>
                  : <p className="etiqueta mb-4 text-meta text-tabaco">Premium</p>}
                {listing.brandName ? <p className="text-guia text-arena">{listing.brandName}</p> : null}
                <h2 className="titulo max-w-[14ch] text-[clamp(4rem,8vw,7.5rem)] leading-[0.88] tracking-[-0.06em] text-balance wrap-break-word">{name}</h2>
                <div className="mt-6 flex flex-wrap items-baseline gap-x-6 gap-y-2">
                  <p className="precio text-[1.75rem]">{formatMxn(listing.priceMxn)}</p>
                  <p className="etiqueta text-meta text-arena">{[listing.year, listing.city].filter(Boolean).join(" · ")}</p>
                </div>
                <Link href={`/autos/${listing.id}`}
                  className={cn("mt-7 inline-flex h-12 items-center gap-2.5 rounded-full bg-hueso px-6 text-[0.9375rem] text-noche transition-colors hover:bg-hueso/90", focusRing)}>
                  Ver el anuncio <ArrowRight className="size-4 stroke-[1.8]" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        );
      })}
      {count > 1 ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0">
          <div className="mx-auto flex max-w-7xl justify-end px-8 pb-14">
            <div className="pointer-events-auto flex items-center gap-3">
              <button type="button" aria-label="Anterior" onClick={() => go(-1)} className={control}><ChevronLeft className="size-5" /></button>
              <p className="etiqueta min-w-16 text-center text-meta text-hueso tabular-nums" aria-live="polite">
                {active + 1} <span className="text-tabaco">/ {count}</span>
              </p>
              <button type="button" aria-label="Siguiente" onClick={() => go(1)} className={control}><ChevronRight className="size-5" /></button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
