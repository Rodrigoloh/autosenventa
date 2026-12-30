import type { ReactNode } from "react";
import {
  DetailSection, GallerySection, KnowSection, PapersSection, SellerCard, SpecSection, StorySection, TimelineSection, VideosSection,
} from "@/components/listing-detail/detail-sections";
import { CoverCarousel } from "@/components/listing-detail/cover-carousel";
import { OpenPhotoButton } from "@/components/listing-detail/open-photo-button";
import { PhotoLightbox, type LightboxPhoto } from "@/components/listing-detail/photo-lightbox";
import { StickyPriceBar, VehicleCover, VehicleTitle } from "@/components/patterns/vehicle-header";
import { VisitChecklist } from "@/components/patterns/visit-checklist";
import { buttonVariants } from "@/components/ui/button-variants";
import { focusRing } from "@/components/ui/styles";
import { coverOrientation, type ListingDetail } from "@/lib/listing-detail";
import { CompleteBadge } from "@/components/publish/score";
import { cn } from "@/lib/utils";

/**
 * Cuerpo del detalle del anuncio. Lo comparten el detalle público y la vista previa del dueño,
 * así la vista previa se ve exactamente igual. `banner` va arriba (aviso de staff o estado del anuncio);
 * `after` va al final de la columna de contenido (comentarios).
 */
export function ListingDetailBody({ detail, photos, price, banner, after, stickyAction, founder = null, dates, completeBadge = false }: {
  detail: ListingDetail; photos: LightboxPhoto[]; price: string;
  banner?: ReactNode; after?: ReactNode; stickyAction: ReactNode; founder?: string | null;
  /** «Publicado el…» / «Actualizado el…» (detalle público). */
  dates?: string[];
  /** Puntaje de 90 o más: «Ficha completa» sobre el nombre. */
  completeBadge?: boolean;
}) {
  const [cover] = photos;
  const orientation = coverOrientation(cover);
  return (
    <main data-fondo="noche" className="texto-usuario min-w-0 flex-1 overflow-x-clip bg-noche text-cuerpo text-hueso scheme-dark">
      {/* `clip` y no `hidden`: no crea contenedor de scroll, así la barra fija sigue funcionando. */}
      <article className="mx-auto w-full max-w-7xl pt-3 sm:px-5 lg:px-8 lg:pt-10">
        {banner}
        <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-x-12 xl:gap-x-16">
          <VehicleCover
            className="mx-3 sm:mx-0 lg:col-start-1 lg:row-start-1"
            frameClassName={orientation === "portrait" ? "lg:aspect-[4/3] lg:h-auto lg:min-h-0" : undefined}
            photoOrientation={orientation}
            photoCount={photos.length}
            showCounter={false}
            photo={cover ? <CoverCarousel photos={photos} portrait={orientation === "portrait"} /> : undefined}
            galleryAction={cover ? (
              <OpenPhotoButton photoId={cover.id} className={cn(buttonVariants({ variant: "secondary" }), "bg-noche/90")}>
                Ver galería
              </OpenPhotoButton>
            ) : undefined}
          />

          {/* Columna fija en escritorio con suficiente alto; en móvil va debajo de la portada. */}
          <header className="columna-fija px-5 pt-7 sm:px-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start lg:pt-0">
            {completeBadge ? <CompleteBadge className="mb-4" /> : null}
            <VehicleTitle eyebrow={detail.eyebrow} brand={detail.brand} model={detail.model} variant={detail.variant}
              accent={detail.accent} price={price} facts={detail.facts} />
            {detail.folio ? <p className="etiqueta mt-3 text-meta text-tabaco">{detail.folio}</p> : null}
            {dates?.length ? (
              <p className="etiqueta mt-5 flex flex-wrap gap-x-4 gap-y-1 text-meta text-tabaco">
                {dates.map((line) => <span key={line}>{line}</span>)}
              </p>
            ) : null}
            <div className="mt-7 hidden border-t border-linea pt-6 lg:block">
              <SellerCard seller={detail.seller} primary founder={founder} />
            </div>
          </header>

          <div className="grid min-w-0 gap-16 px-5 pt-16 pb-16 sm:px-0 lg:col-start-1 lg:row-start-2 lg:pb-24">
            <GallerySection photos={photos} />
            <VideosSection videos={detail.videos} />
            <StorySection detail={detail} />
            <DetailSection id="lo-que-cuenta" title="Lo que cuenta el vendedor">
              <VisitChecklist items={detail.checklist} />
            </DetailSection>
            <TimelineSection detail={detail} />
            <KnowSection detail={detail} photos={photos} />
            <SpecSection detail={detail} />
            <PapersSection detail={detail} />
            <DetailSection title="Quién lo vende" className="lg:hidden">
              <SellerCard seller={detail.seller} founder={founder} />
            </DetailSection>
            {after}
          </div>
        </div>

        <PhotoLightbox photos={photos} />
        <StickyPriceBar className="lg:hidden" price={price} action={stickyAction} />
      </article>
    </main>
  );
}

/** Enlace con el estilo de foco de la página, para banners. */
export const bannerLink = cn("underline decoration-1 underline-offset-6", focusRing);
