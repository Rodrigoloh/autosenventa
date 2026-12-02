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
  const touchStart = useRef<number | null>(null);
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
  const photo = photos[index];
  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Galería a pantalla completa"
      className="fixed inset-0 z-[100] flex flex-col bg-noche text-hueso"
      onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientX ?? null; }}
      onTouchEnd={(event) => {
        if (touchStart.current === null) return;
        const delta = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current;
        if (Math.abs(delta) > 45) changePhoto(delta > 0 ? -1 : 1);
        touchStart.current = null;
      }}
    >
      <div className="flex h-16 shrink-0 items-center justify-between px-4 pt-[env(safe-area-inset-top)]">
        <span className="etiqueta text-dato tabular-nums">{index + 1} / {photos.length}</span>
        <button ref={closeRef} type="button" aria-label="Cerrar galería" onClick={() => setIndex(null)} className={control}><X className="size-5" /></button>
      </div>
      <div className="relative min-h-0 flex-1">
        <img src={photo?.signedUrl ?? ""} alt={`Fotografía ${index + 1} del vehículo`} width={photo?.width} height={photo?.height} className="size-full object-contain" />
        <button type="button" aria-label="Fotografía anterior" onClick={() => changePhoto(-1)} className={cn(control, "absolute top-1/2 left-3 -translate-y-1/2")}><ChevronLeft /></button>
        <button type="button" aria-label="Siguiente fotografía" onClick={() => changePhoto(1)} className={cn(control, "absolute top-1/2 right-3 -translate-y-1/2")}><ChevronRight /></button>
      </div>
      <div className="flex h-24 shrink-0 gap-2 overflow-x-auto p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {photos.map((item, itemIndex) => (
          <button
            key={item.id}
            type="button"
            aria-label={`Abrir fotografía ${itemIndex + 1}`}
            aria-current={itemIndex === index ? "true" : undefined}
            onClick={() => setIndex(itemIndex)}
            className={cn("relative aspect-[4/3] h-full shrink-0 overflow-hidden rounded-[6px] border-2", itemIndex === index ? "border-hueso" : "border-transparent opacity-70 hover:opacity-100", focusRing)}
          >
            <img src={item.signedUrl} alt="" loading="lazy" className="size-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}
