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
import { getPublicListing } from "@/lib/public-listing-detail";
import { COMPLETE_BADGE_SCORE } from "@/lib/br28-draft";
import { getPublicListingPhotos } from "@/lib/listing-media";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AutoPage({ params }: { params: Promise<{ slug: string }> }) {
  const id = (await params).slug;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const listing = await getPublicListing(id, supabase);
  if (!listing) notFound();
  const [photos, viewer, richResult, commentsResult, scoreResult] = await Promise.all([getPublicListingPhotos(id), getViewer(), supabase.rpc("get_public_listing_rich", { target_listing_id: id }), supabase.rpc("get_public_listing_comments", { target_listing_id: id }), supabase.rpc("get_public_listing_scores", { target_ids: [id] })]);
  // BR-28: mismo puntaje que la tarjeta. Si falta, no se muestra el distintivo (no se inventa 0).
  const completenessScore = (scoreResult.data as Array<{ listing_id: string; score: number }> | null)?.find((row) => row.listing_id === id)?.score;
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
      detail={detail}
      photos={visiblePhotos}
      price={price}
      founder={founder}
      dates={detailListingDates(listing.publishedAt, listing.updatedAt)}
      completeBadge={completenessScore !== undefined && completenessScore >= COMPLETE_BADGE_SCORE}
      banner={viewer && ["staff", "admin"].includes(viewer.role) ? (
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
