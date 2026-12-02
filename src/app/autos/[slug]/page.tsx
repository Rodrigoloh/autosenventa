/* eslint-disable @next/next/no-img-element -- las fotografías usan URLs privadas firmadas y efímeras */
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import {
  DetailSection, GallerySection, KnowSection, PapersSection, SellerCard, SpecSection, StorySection, TimelineSection, VideosSection,
} from "@/components/listing-detail/detail-sections";
import { OpenPhotoButton } from "@/components/listing-detail/open-photo-button";
import { PhotoLightbox, type LightboxPhoto } from "@/components/listing-detail/photo-lightbox";
import { ListingComments, type PublicComment } from "@/components/listing-comments";
import { StickyPriceBar, VehicleCover, VehicleTitle } from "@/components/patterns/vehicle-header";
import { VisitChecklist } from "@/components/patterns/visit-checklist";
import { buttonVariants } from "@/components/ui/button-variants";
import { focusRing } from "@/components/ui/styles";
import { getViewer } from "@/lib/auth";
import { buildListingDetail, coverOrientation, EMPTY_RICH, type PublicListing, type RichListingData } from "@/lib/listing-detail";
import { formatMxn } from "@/lib/listing-display";
import { getPublicListingPhotos } from "@/lib/listing-media";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AutoPage({ params }: { params: Promise<{ slug: string }> }) {
  const id = (await params).slug;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_public_listing", { target_listing_id: id }).maybeSingle();
  if (!data) notFound();
  const listing = data as PublicListing;
  const [photos, viewer, richResult, commentsResult] = await Promise.all([getPublicListingPhotos(id), getViewer(), supabase.rpc("get_public_listing_rich", { target_listing_id: id }), supabase.rpc("get_public_listing_comments", { target_listing_id: id })]);
  if (!photos) notFound();

  const detail = buildListingDetail(listing, (richResult.data ?? EMPTY_RICH) as RichListingData);
  const visiblePhotos: LightboxPhoto[] = photos.flatMap((photo) => (
    !photo.deletionPending && photo.signedUrl ? [{ id: photo.id, signedUrl: photo.signedUrl, width: photo.width, height: photo.height }] : []
  ));
  const [cover] = visiblePhotos;
  const orientation = coverOrientation(cover);
  const price = formatMxn(listing.price_mxn);
  const sellerHref = `/u/${listing.owner_username}`;

  return (
    <main className="min-w-0 flex-1 bg-noche text-cuerpo text-hueso scheme-dark">
      {/* Sin overflow en el artículo: la barra fija necesita que ningún contenedor la recorte. */}
      <article className="mx-auto w-full max-w-7xl pt-3 sm:px-5 lg:px-8 lg:pt-10">
        {viewer && ["staff", "admin"].includes(viewer.role) ? (
          <aside aria-label="Navegación staff" className="mx-5 mb-5 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-linea px-4 py-3 text-nota sm:mx-0">
            <span className="text-arena">Vista pública</span>
            <Link href={`/staff/anuncios/${listing.id}`} className={cn("underline decoration-1 underline-offset-6", focusRing)}>Abrir en staff</Link>
          </aside>
        ) : null}

        <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-x-12 xl:gap-x-16">
          <VehicleCover
            className="mx-3 sm:mx-0 lg:col-start-1 lg:row-start-1"
            frameClassName={orientation === "portrait" ? "lg:aspect-[4/3] lg:h-auto lg:min-h-0" : undefined}
            photoOrientation={orientation}
            photoCount={visiblePhotos.length}
            photo={cover ? (
              <OpenPhotoButton photoId={cover.id} aria-label="Abrir fotografía principal" className={cn("absolute inset-0 block size-full", focusRing, "focus-visible:-outline-offset-4")}>
                <img
                  src={cover.signedUrl}
                  alt="Fotografía principal del vehículo"
                  width={cover.width}
                  height={cover.height}
                  fetchPriority="high"
                  className={cn("size-full object-cover", orientation === "portrait" && "lg:object-contain")}
                />
              </OpenPhotoButton>
            ) : undefined}
            galleryAction={cover ? (
              <OpenPhotoButton photoId={cover.id} className={cn(buttonVariants({ variant: "secondary" }), "border-transparent bg-noche/90 hover:border-hueso")}>
                Ver galería
              </OpenPhotoButton>
            ) : undefined}
          />

          {/* Columna fija en escritorio con suficiente alto; en móvil va debajo de la portada. */}
          <header className="columna-fija px-5 pt-7 sm:px-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start lg:pt-0">
            <VehicleTitle
              eyebrow={detail.eyebrow}
              brand={detail.brand}
              model={detail.model}
              variant={detail.variant}
              accent={detail.accent}
              price={price}
              facts={detail.facts}
            />
            <div className="mt-7 hidden border-t border-linea pt-6 lg:block">
              <SellerCard seller={detail.seller} primary />
            </div>
            <section aria-labelledby="antes-titulo" className="mt-10 lg:mt-9">
              <h2 id="antes-titulo" className="titulo mb-3.5 text-titulo-s">Antes de ir a verlo</h2>
              <VisitChecklist items={detail.checklist} />
            </section>
          </header>

          <div className="grid min-w-0 gap-16 px-5 pt-16 pb-16 sm:px-0 lg:col-start-1 lg:row-start-2 lg:pb-24">
            <GallerySection photos={visiblePhotos} />
            <VideosSection videos={detail.videos} />
            <StorySection detail={detail} />
            <TimelineSection detail={detail} />
            <KnowSection detail={detail} photos={visiblePhotos} />
            <SpecSection detail={detail} />
            <PapersSection detail={detail} />
            <DetailSection title="Quién lo vende" className="lg:hidden">
              <SellerCard seller={detail.seller} />
            </DetailSection>
            <ListingComments listingId={id} comments={(commentsResult.data ?? []) as PublicComment[]} signedIn={Boolean(viewer)} />
          </div>
        </div>

        <PhotoLightbox photos={visiblePhotos} />
        <StickyPriceBar
          className="lg:hidden"
          price={price}
          action={<Link href={sellerHref} className={buttonVariants()}>Ver perfil del vendedor</Link>}
        />
      </article>
    </main>
  );
}
