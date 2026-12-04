"use client";
/* eslint-disable @next/next/no-img-element -- las fotografías usan URLs privadas firmadas y efímeras */

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

export const OPEN_PHOTO_EVENT = "drvn:open-photo";

export type LightboxPhoto = { id: string; signedUrl: string; width: number; height: number };

const control = cn("grid size-11 place-items-center rounded-full border border-linea-fuerte bg-noche/90 text-hueso hover:border-hueso", focusRing);

/**
 * Galería a pantalla completa. Se abre con el evento `drvn:open-photo` (id de la foto), así la portada,
 * el mosaico y los defectos pueden abrirla desde cualquier parte de la página.
 * Conserva el teclado, el gesto táctil y el regreso del foco al botón que la abrió.
 */
export function PhotoLightbox({ photos }: { photos: LightboxPhoto[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLUListElement>(null);
  /** Índice que acaba de llegar del dedo: no hay que volver a desplazar la pista. */
  const fromScroll = useRef(false);
  const isOpen = index !== null;
  const changePhoto = useCallback((step: number) => setIndex((current) => current === null ? null : (current + step + photos.length) % photos.length), [photos.length]);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        const buttons = dialogRef.current?.querySelectorAll<HTMLButtonElement>("button");
        const first = buttons?.[0]; const last = buttons?.[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
      if (event.key === "Escape") setIndex(null);
      if (event.key === "ArrowLeft") changePhoto(-1);
      if (event.key === "ArrowRight") changePhoto(1);
    };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener("keydown", onKey); openerRef.current?.focus(); };
  }, [changePhoto, isOpen]);

  // Botones, teclado y miniaturas mueven la pista; el dedo la mueve solo.
  useEffect(() => {
    const track = trackRef.current;
    if (index === null || !track) return;
    if (fromScroll.current) { fromScroll.current = false; return; }
    track.scrollTo({ left: index * track.clientWidth, behavior: "instant" });
  }, [index]);

  const onScroll = () => {
    const track = trackRef.current;
    if (!track?.clientWidth) return;
    const next = Math.round(track.scrollLeft / track.clientWidth);
    if (next !== index && Math.abs(track.scrollLeft - next * track.clientWidth) < 2) { fromScroll.current = true; setIndex(next); }
  };

  useEffect(() => {
    const open = (event: Event) => {
      const target = photos.findIndex((photo) => photo.id === (event as CustomEvent<string>).detail);
      if (target < 0) return;
      openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setIndex(target);
    };
    window.addEventListener(OPEN_PHOTO_EVENT, open);
    return () => window.removeEventListener(OPEN_PHOTO_EVENT, open);
  }, [photos]);

  if (index === null) return null;
  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Galería a pantalla completa"
      className="fixed inset-0 z-[100] bg-noche text-hueso"
    >
      {/* Pista a pantalla completa: cada foto centrada con contain, sin recorte. Se desliza con el dedo. */}
      <ul ref={trackRef} onScroll={onScroll} className="sin-barra absolute inset-0 flex snap-x snap-mandatory overflow-x-auto overscroll-contain">
        {photos.map((item, itemIndex) => (
          <li key={item.id} aria-hidden={itemIndex !== index} className="grid h-full w-full flex-none snap-center snap-always place-items-center">
            {Math.abs(itemIndex - index) <= 2 ? (
              <img src={item.signedUrl} alt={`Fotografía ${itemIndex + 1} del vehículo`} width={item.width} height={item.height} draggable={false}
                className="max-h-full max-w-full object-contain select-none" />
            ) : null}
          </li>
        ))}
      </ul>
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-linear-to-b from-noche/80 to-transparent px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-6 [&>*]:pointer-events-auto">
        <button ref={closeRef} type="button" aria-label="Cerrar galería" onClick={() => setIndex(null)} className={control}><X className="size-5" /></button>
        <span className="etiqueta rounded-full bg-noche/80 px-3 py-2 text-dato tabular-nums" aria-live="polite">{index + 1} / {photos.length}</span>
      </div>
      <button type="button" aria-label="Fotografía anterior" onClick={() => changePhoto(-1)} className={cn(control, "absolute top-1/2 left-3 hidden -translate-y-1/2 sm:grid")}><ChevronLeft /></button>
      <button type="button" aria-label="Siguiente fotografía" onClick={() => changePhoto(1)} className={cn(control, "absolute top-1/2 right-3 hidden -translate-y-1/2 sm:grid")}><ChevronRight /></button>
      <div className="sin-barra absolute inset-x-0 bottom-0 flex h-20 gap-2 overflow-x-auto bg-linear-to-t from-noche/85 to-transparent px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {photos.map((item, itemIndex) => (
          <button
            key={item.id}
            type="button"
            aria-label={`Abrir fotografía ${itemIndex + 1}`}
            aria-current={itemIndex === index ? "true" : undefined}
            onClick={() => setIndex(itemIndex)}
            className={cn("relative aspect-[4/3] h-full shrink-0 overflow-hidden rounded-[6px] border-2", itemIndex === index ? "border-hueso" : "border-transparent opacity-60 hover:opacity-100", focusRing)}
          >
            <img src={item.signedUrl} alt="" loading="lazy" className="size-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}
