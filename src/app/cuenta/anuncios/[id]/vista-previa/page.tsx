import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ListingDetailBody } from "@/components/listing-detail/listing-detail-body";
import type { LightboxPhoto } from "@/components/listing-detail/photo-lightbox";
import { StatusLabel } from "@/components/status-label";
import { buttonVariants } from "@/components/ui/button-variants";
import { buildListingDetail } from "@/lib/listing-detail";
import { getOwnerRichListing } from "@/lib/owner-rich-listing";
import { ListingSubmissionPanel } from "@/components/listing-submission-panel";
import { requireUser } from "@/lib/auth";
import { formatDate, formatMxn } from "@/lib/listing-display";
import { getPrivateListingPhotos } from "@/lib/listing-media";
import { EDITABLE_LISTING_STATUSES } from "@/lib/listing-validation";
import { createClient } from "@/lib/supabase/server";
import type { ListingStatus } from "@/lib/constants";
import { siteConfig } from "@/lib/site-config";

/** Aviso al vendedor mientras su anuncio está en revisión. La parte del correo depende de que existan esos avisos. */
const REVIEW_NOTICE = siteConfig.features.reviewEmails
  ? "Lo estamos revisando. Te avisamos por correo cuando esté publicado o si hace falta algún cambio."
  : "Lo estamos revisando.";

export const dynamic = "force-dynamic";
/** Fuera del panel de Mi cuenta: la vista previa se ve igual que el detalle público. */
export const metadata: Metadata = { title: "Vista previa", robots: { index: false, follow: false } };

type PreviewListing = {
  id: string; title: string; status: ListingStatus; submitted_at: string | null; variant: string | null; year: number | null;
  price_mxn: number | string | null; mileage_km: number | null; city: string | null; state_region: string | null;
  exterior_color: string | null; interior_color: string | null;
  body_style: string | null; transmission: string | null; drivetrain: string | null; fuel_type: string | null; engine: string | null;
  owner_description: string | null; ownership_history: string | null; maintenance_history: string | null;
  modifications: string | null; known_issues: string | null; sale_reason: string | null;
  brands: { name: string } | null; models: { name: string } | null;
};

type PostPublicationEvent = {
  listing_id: string; action: "paused" | "resumed" | "returned_to_review"; reason: string | null; created_at: string;
};

/** Aviso de estado sobre noche: punto y etiqueta en DM Mono, texto y acciones; sin cajas de color. */
function Notice({ status, label, children, tone = "normal" }: { status: ListingStatus; label: string; children: React.ReactNode; tone?: "normal" | "peligro" }) {
  return (
    <section role="status" className={`grid gap-2 border-l-2 py-1 pl-4 ${tone === "peligro" ? "border-peligro" : "border-hueso/20"}`}>
      <StatusLabel status={status} label={label} />
      <div className="grid gap-1.5 text-arena [&_h2]:text-hueso">{children}</div>
    </section>
  );
}

export default async function ListingPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireUser();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("listings").select(
    "id,title,status,submitted_at,variant,year,price_mxn,mileage_km,city,state_region,exterior_color,interior_color,body_style,transmission,drivetrain,fuel_type,engine,owner_description,ownership_history,maintenance_history,modifications,known_issues,sale_reason,brands(name),models(name)",
  ).eq("id", id).eq("owner_id", viewer.id).maybeSingle();
  if (!data) notFound();
  const listing = data as unknown as PreviewListing;
  const photos = await getPrivateListingPhotos(id, viewer.id);
  const editable = EDITABLE_LISTING_STATUSES.includes(listing.status as (typeof EDITABLE_LISTING_STATUSES)[number]);
  const canSubmit = listing.status === "draft" || listing.status === "changes_requested";
  const [readiness, decision, events] = await Promise.all([
    canSubmit ? supabase.rpc("get_listing_submission_readiness", { target_listing_id: id }) : Promise.resolve(null),
    supabase.from("listing_review_decisions").select("decision,message,created_at").eq("listing_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.rpc("get_owner_post_publication_events"),
  ]);
  const publicationEvent = ((events.data ?? []) as PostPublicationEvent[]).find((event) => event.listing_id === id);
  const rich = await getOwnerRichListing(supabase, id);
  const detail = buildListingDetail({
    ...listing, brand_name: listing.brands?.name ?? null, model_name: listing.models?.name ?? null, owner_username: viewer.username ?? "tu-usuario", publishedAt: null, updatedAt: null,
  }, rich);
  const visiblePhotos: LightboxPhoto[] = (photos ?? []).flatMap((photo) => (
    !photo.deletionPending && photo.signedUrl ? [{ id: photo.id, signedUrl: photo.signedUrl, width: photo.width, height: photo.height }] : []
  ));
  const inReview = listing.status === "submitted" || (listing.status === "in_review" && publicationEvent?.action !== "returned_to_review");

  const banner = (
    <div className="mx-5 mb-8 grid gap-6 sm:mx-0">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-linea pb-5">
        <div className="min-w-0">
          <p className="antetitulo text-acento">{listing.status === "published" ? "Tu anuncio" : "Vista previa"}</p>
          <h2 className="titulo mt-2 text-titulo-xs [overflow-wrap:anywhere]">{listing.title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {editable ? <Link href={`/cuenta/anuncios/${id}/editar`} className={buttonVariants()}>Volver a editar</Link> : null}
          <Link href="/cuenta/anuncios" className={buttonVariants({ variant: "secondary" })}>Mis anuncios</Link>
        </div>
      </div>
      {listing.status === "published"
        ? <Notice status="published" label="Publicado"><p>Publicado. {publicationEvent?.action === "resumed" ? "Tu anuncio está nuevamente visible en el marketplace." : "Tu anuncio ya está visible en el marketplace."} <Link href={`/autos/${id}`} className="text-hueso underline underline-offset-4">Ver publicación</Link></p></Notice>
        : <p role="note" className="ayuda">Vista previa privada. Este anuncio todavía no está publicado.</p>}
      {inReview ? <Notice status={listing.status} label={listing.status === "submitted" ? "Enviado a revisión" : "En revisión"}><p>{REVIEW_NOTICE}{listing.submitted_at ? ` Enviado el ${formatDate(listing.submitted_at)}.` : ""}</p></Notice> : null}
      {listing.status === "paused" ? <Notice status="paused" label="Publicación pausada"><h2>Tu anuncio no está visible actualmente.</h2>{publicationEvent?.reason ? <p className="whitespace-pre-wrap">{publicationEvent.reason}</p> : null}</Notice> : null}
      {listing.status === "in_review" && publicationEvent?.action === "returned_to_review" ? <Notice status="in_review" label="En revisión"><h2>Tu anuncio regresó a revisión.</h2><p>El equipo está revisando nuevamente la publicación.</p>{publicationEvent.reason ? <p className="whitespace-pre-wrap">{publicationEvent.reason}</p> : null}</Notice> : null}
      {listing.status === "changes_requested" ? (
        <Notice status="changes_requested" label="Cambios solicitados" tone="peligro">
          <h2 id="review-update-heading">Tu anuncio requiere cambios.</h2>
          {decision.data?.message ? <p className="whitespace-pre-wrap">{decision.data.message}</p> : null}
          {decision.data?.created_at ? <p className="ayuda">Fecha de decisión: {formatDate(decision.data.created_at)}</p> : null}
          <Link href={`/cuenta/anuncios/${id}/editar`} className="w-fit text-hueso underline underline-offset-4">Editar y corregir</Link>
        </Notice>
      ) : null}
      {listing.status === "rejected" ? (
        <Notice status="rejected" label="Rechazado" tone="peligro">
          <h2 id="review-update-heading">Tu anuncio fue rechazado.</h2>
          {decision.data?.message ? <p className="whitespace-pre-wrap">{decision.data.message}</p> : null}
          {decision.data?.created_at ? <p className="ayuda">Fecha de decisión: {formatDate(decision.data.created_at)}</p> : null}
          <p>Este anuncio no puede editarse ni reenviarse en esta versión.</p>
        </Notice>
      ) : null}
      {canSubmit && readiness ? <div className="cromo-privado"><ListingSubmissionPanel listingId={id} readinessCodes={(readiness.data as string[] | null) ?? []} /></div> : null}
    </div>
  );

  return (
    <ListingDetailBody detail={detail} photos={visiblePhotos} price={formatMxn(listing.price_mxn)} banner={banner}
        stickyAction={editable ? <Link href={`/cuenta/anuncios/${id}/editar`} className={buttonVariants()}>Volver a editar</Link> : <Link href="/cuenta/anuncios" className={buttonVariants()}>Mis anuncios</Link>} />
  );
}
