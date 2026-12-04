"use client";
/* eslint-disable @next/next/no-img-element -- las fotografías usan URLs privadas firmadas y efímeras */

import { useRef, useState } from "react";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
import { OpenPhotoButton } from "./open-photo-button";
import type { LightboxPhoto } from "./photo-lightbox";

/**
 * Portada del detalle: las fotos del anuncio en una pista con scroll-snap, sin avance automático.
 * Tocar una foto abre la galería en esa misma foto. El contador sigue al dedo.
 */
export function CoverCarousel({ photos, portrait = false }: { photos: LightboxPhoto[]; portrait?: boolean }) {
  const track = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const onScroll = () => {
    const list = track.current;
    if (list?.clientWidth) setActive(Math.round(list.scrollLeft / list.clientWidth));
  };
  return (
    <>
      <ul ref={track} onScroll={onScroll} aria-label="Fotografías del vehículo"
        className="sin-barra absolute inset-0 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain">
        {photos.map((photo, index) => (
          <li key={photo.id} className="relative h-full w-full flex-none snap-start snap-always">
            <OpenPhotoButton photoId={photo.id} aria-label={index ? `Ver fotografía ${index + 1} en pantalla completa` : "Abrir fotografía principal"}
              className={cn("absolute inset-0 block size-full", focusRing, "focus-visible:-outline-offset-4")}>
              <img
                src={photo.signedUrl}
                alt={index ? "" : "Fotografía principal del vehículo"}
                width={photo.width}
                height={photo.height}
                fetchPriority={index ? undefined : "high"}
                loading={index ? "lazy" : undefined}
                className={cn("size-full object-cover", index === 0 && portrait && "lg:object-contain")}
              />
            </OpenPhotoButton>
          </li>
        ))}
      </ul>
      {photos.length ? (
        <p className="etiqueta pointer-events-none absolute bottom-3 left-3 rounded-full bg-noche/90 px-3 py-2 text-dato tabular-nums" aria-live="polite">
          <span className="sr-only">Foto </span>{active + 1} / {photos.length}
        </p>
      ) : null}
    </>
  );
}
