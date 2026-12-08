import { hasRequiredRole } from "@/lib/auth-policy";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ListingComments, type PublicComment } from "@/components/listing-comments";
import { bannerLink, ListingDetailBody } from "@/components/listing-detail/listing-detail-body";
import type { LightboxPhoto } from "@/components/listing-detail/photo-lightbox";
import { buttonVariants } from "@/components/ui/button-variants";
import { getViewer } from "@/lib/auth";
import { getFoundingSeller } from "@/lib/seller-access-server";
import { buildListingDetail, EMPTY_RICH, type RichListingData } from "@/lib/listing-detail";
import { detailListingDates } from "@/lib/listing-dates";
import { formatMxn } from "@/lib/listing-display";
import { COMPLETE_BADGE_SCORE } from "@/lib/br28-draft";
import { getSignedListingVideo } from "@/lib/listing-video";
import { getPublicListing } from "@/lib/public-listing-detail";
import { getPublicListingPhotos } from "@/lib/listing-media";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AutoPage({ params }: { params: Promise<{ slug: string }> }) {
  const id = (await params).slug;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const listing = await getPublicListing(id, supabase);
  if (!listing) notFound();
  const [photos, viewer, richResult, commentsResult, videoUrl, scores] = await Promise.all([getPublicListingPhotos(id), getViewer(), supabase.rpc("get_public_listing_rich", { target_listing_id: id }), supabase.rpc("get_public_listing_comments", { target_listing_id: id }), getSignedListingVideo(id), supabase.rpc("get_public_listing_scores", { target_ids: [id] })]);
  const publicScore = (scores.data as { listing_id: string; score: number }[] | null)?.find(row => row.listing_id === id)?.score;
  if (!photos) notFound();

  const founder = await getFoundingSeller(listing.owner_username);
  const detail = buildListingDetail(listing, (richResult.data ?? EMPTY_RICH) as RichListingData);
  const visiblePhotos: LightboxPhoto[] = photos.flatMap((photo) => (
    !photo.deletionPending && photo.signedUrl ? [{ id: photo.id, signedUrl: photo.signedUrl, width: photo.width, height: photo.height }] : []
  ));
  const price = formatMxn(listing.price_mxn);
  const sellerHref = `/u/${listing.owner_username}`;

  return (
    <ListingDetailBody
      detail={{ ...detail, videos: videoUrl ? [...detail.videos, { id: "uploaded", embed: videoUrl, title: "Video del anuncio", uploaded: true }] : detail.videos }}
      photos={visiblePhotos}
      completeBadge={typeof publicScore === "number" && publicScore >= COMPLETE_BADGE_SCORE}
      price={price}
      founder={founder}
      dates={detailListingDates(listing.publishedAt, listing.updatedAt)}
      banner={viewer && hasRequiredRole(viewer, ["staff", "admin"]) ? (
        <aside aria-label="Navegación staff" className="mx-5 mb-5 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-linea px-4 py-3 text-nota sm:mx-0">
          <span className="text-arena">Vista pública</span>
          <Link href={`/staff/anuncios/${listing.id}`} className={bannerLink}>Abrir en staff</Link>
        </aside>
      ) : null}
      after={<ListingComments listingId={id} comments={(commentsResult.data ?? []) as PublicComment[]} signedIn={Boolean(viewer)} />}
      stickyAction={<Link href={sellerHref} className={buttonVariants()}>Ver perfil del vendedor</Link>}
    />
  );
}
