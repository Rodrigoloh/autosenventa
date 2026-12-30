import { CopyButton } from "@/components/invitacion/staff";
import { getPublicEnv } from "@/lib/env";
import { publishedMessage } from "@/lib/invitacion";
import { hasRequiredRole } from "@/lib/auth-policy";
import { notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { CLAIM_FORM_ID, ClaimReviewForm } from "@/components/claim-review-form";
import { DECISION_FORM_ID, DecisionButtons, ReviewDecisionForm } from "@/components/review-decision-form";
import { Autoaprobacion } from "@/components/staff/autoaprobacion";
import { camposDeFila, Chips, Datos, Partes, Seccion } from "@/components/staff/revision-ficha";
import { puedeAutoaprobar } from "@/lib/captura/contrato-br32";
import { ListingPhotoGallery } from "@/components/listing-photo-gallery";
import { ListingPublicationControls } from "@/components/listing-publication-controls";
import { requireRole } from "@/lib/auth";
import type { ListingStatus } from "@/lib/constants";
import { formatDate, formatMxn, LISTING_STATUS_LABELS } from "@/lib/listing-display";
import { richValueLabel, ORIGINALITY_LABELS } from "@/lib/listing-labels";
import { getStaffListingPhotos } from "@/lib/listing-media";
import { createClient } from "@/lib/supabase/server";
import { StatusLabel } from "@/components/status-label";
import { VideoRevision } from "@/components/staff/video-revision";
import { normalizeStaffListingSearch, parseStaffListingView, STAFF_LISTING_VIEW_COPY, staffListingViewHref } from "@/lib/staff-listing-views";

const visibleStatuses = ["submitted", "in_review", "changes_requested", "approved", "rejected", "published", "paused", "archived"];

type ReviewListing = {
  id: string; title: string; folio: string | null; status: ListingStatus; submitted_at: string | null; reviewer_id: string | null; review_started_at: string | null;
  variant: string | null; year: number | null; price_mxn: number | string | null; mileage_km: number | null;
  city: string | null; state_region: string | null; exterior_color: string | null; interior_color: string | null;
  body_style: string | null; transmission: string | null; drivetrain: string | null; fuel_type: string | null; engine: string | null;
  owner_description: string | null; ownership_history: string | null; maintenance_history: string | null;
  modifications: string | null; known_issues: string | null; sale_reason: string | null; usage_history: string | null;
  brands: { name: string } | null; models: { name: string } | null;
  owner_id: string; owner: { display_name: string | null; username: string | null } | null; reviewer: { display_name: string | null; username: string | null } | null;
};

type HistoryItem = {
  id: number; from_status: string; to_status: string; review_note: string | null; created_at: string;
  actor: { display_name: string | null } | null;
};

type PublicationEvent = {
  id: number; action: "paused" | "resumed" | "returned_to_review"; reason: string | null; created_at: string;
  actor: { display_name: string | null; username: string | null } | null;
};

export default async function ReviewListingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewer = await requireRole(["staff", "admin"]);
  const { id } = await params;
  const query = await searchParams;
  const result = query.result;
  const returnView = parseStaffListingView(query.from) ?? "all";
  const returnSearch = normalizeStaffListingSearch(query.q) ?? "";
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("listings").select(
    "id,owner_id,title,folio,status,submitted_at,reviewer_id,review_started_at,variant,year,price_mxn,mileage_km,city,state_region,exterior_color,interior_color,body_style,transmission,drivetrain,fuel_type,engine,owner_description,ownership_history,maintenance_history,modifications,known_issues,sale_reason,usage_history,brands(name),models(name),owner:profiles!listings_owner_id_fkey(display_name,username),reviewer:profiles!listings_reviewer_id_fkey(display_name,username)",
  ).eq("id", id).maybeSingle();
  if (!data || !visibleStatuses.includes(data.status)) notFound();
  const listing = data as unknown as ReviewListing;

  const [photos, submission, history, decisions, publicationEvents, richOwnership, richDocumentation, richEquipment, richMods, richFlaws, richService, richVideos, richIncluded, detailPhotos] = await Promise.all([
    getStaffListingPhotos(id),
    supabase.from("listing_submissions").select("attest_owner_authorized,attest_information_truthful,attest_modifications_and_issues_disclosed,attest_legal_documentation,attestation_version,created_at").eq("listing_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("listing_status_history").select("id,from_status,to_status,review_note,created_at,actor:profiles!listing_status_history_actor_id_fkey(display_name)").eq("listing_id", id).order("created_at", { ascending: true }),
    supabase.from("listing_review_decisions").select("id,decision,message,created_at,reviewer:profiles!listing_review_decisions_reviewer_id_fkey(display_name,username)").eq("listing_id", id).order("created_at", { ascending: true }),
    supabase.from("listing_post_publication_events").select("id,action,reason,created_at,actor:profiles!listing_post_publication_events_actor_id_fkey(display_name,username)").eq("listing_id", id).order("created_at", { ascending: true }),
    supabase.from("listing_ownership_details").select("*").eq("listing_id",id).maybeSingle(),
    supabase.from("listing_documentation").select("*").eq("listing_id",id).maybeSingle(),
    supabase.from("listing_equipment").select("*").eq("listing_id",id),supabase.from("listing_modifications").select("*").eq("listing_id",id),supabase.from("listing_flaws").select("*").eq("listing_id",id),supabase.from("listing_service_records").select("*").eq("listing_id",id),supabase.from("listing_videos").select("*").eq("listing_id",id),
    supabase.from("listing_included_items").select("*").eq("listing_id",id).order("sort_order"),
    supabase.from("listing_detail_photos").select("flaw_id,modification_id,media_id").eq("listing_id",id).order("sort_order"),
  ]);
  const { data: receipts } = await supabase.from('listing_service_receipts').select('service_id').eq('listing_id', id);
  const attestation = submission.data;
  // BR-33: el video subido (con `storage_path`) se revisa aparte de los enlaces antiguos.
  const subido = (richVideos.data ?? []).find((item) => item.storage_path);
  const enlaces = (richVideos.data ?? []).filter((item) => !item.storage_path);
  // Staff y admin no revisan su propio anuncio; superadmin sí (y además puede autoaprobarlo).
  const mayReviewListing = listing.owner_id !== viewer.id || hasRequiredRole(viewer, ["superadmin"]);
  const propio = <p role="status" className="text-nota font-medium text-arena">Otra persona de staff debe revisar tu anuncio.</p>;
  const reviewControl = !mayReviewListing && (listing.status === "submitted" || listing.status === "in_review")
    ? propio
    : listing.status === "submitted"
    ? <ClaimReviewForm listingId={id} />
    : listing.status === "in_review" && listing.reviewer_id === viewer.id
      ? <p role="status" className="text-nota font-medium text-hueso">Revisión asignada a tu cuenta. En revisión desde {listing.review_started_at ? formatDate(listing.review_started_at) : "fecha desconocida"}</p>
      : listing.status === "in_review"
        ? <p role="alert" className="text-nota font-medium text-arena">Otro miembro de staff tomó esta revisión. Asignada a {listing.reviewer?.username ? `@${listing.reviewer.username}` : listing.reviewer?.display_name || "otro miembro de staff"}.</p>
        : <p className="text-nota font-medium">Esta revisión ya terminó con estado {LISTING_STATUS_LABELS[listing.status]}.</p>;

  const decide = mayReviewListing && listing.status === "in_review" && (listing.reviewer_id === viewer.id || hasRequiredRole(viewer, ["admin"]));
  const barra = listing.status === "submitted" && mayReviewListing
    ? <button type="submit" form={CLAIM_FORM_ID} className="min-h-11 rounded-full bg-hueso px-5 text-sm font-bold text-noche hover:bg-hueso/90">Tomar revisión</button>
    : decide ? <><DecisionButtons form={DECISION_FORM_ID} /><a href="#decision" className="text-nota text-arena underline underline-offset-4">Escribir mensaje</a></> : null;
  const autoaprobar = puedeAutoaprobar(viewer, listing.owner_id) && (listing.status === "submitted" || (listing.status === "in_review" && listing.reviewer_id === viewer.id));

  return (
    <article className="text-hueso">
      <Link href={staffListingViewHref(returnView, returnSearch)} className="mb-5 inline-flex min-h-11 items-center text-nota text-arena underline underline-offset-4 hover:text-hueso">← Volver a {returnSearch ? `resultados de “${returnSearch}”` : STAFF_LISTING_VIEW_COPY[returnView].title}</Link>
      {result === "published" ? <p role="status" className="mb-5 rounded-[0.75rem] border border-linea bg-tarjeta p-4 text-nota font-medium text-hueso">Anuncio aprobado y publicado.</p> : result === "paused" ? <p role="status" className="mb-5 rounded-[0.75rem] border border-linea bg-tarjeta p-4 text-nota font-medium text-arena">Publicación pausada.</p> : result === "resumed" ? <p role="status" className="mb-5 rounded-[0.75rem] border border-linea bg-tarjeta p-4 text-nota font-medium text-hueso">Publicación reanudada.</p> : result === "returned_to_review" ? <p role="status" className="mb-5 rounded-[0.75rem] border border-linea bg-tarjeta p-4 text-nota font-medium text-arena">El anuncio regresó a revisión y quedó asignado a tu cuenta.</p> : result === "changes_requested" ? <p role="status" className="mb-5 rounded-[0.75rem] border border-linea bg-tarjeta p-4 text-nota font-medium text-arena">Cambios solicitados al propietario.</p> : result === "rejected" ? <p role="status" className="mb-5 rounded-[0.75rem] border border-peligro/40 bg-peligro-suave p-4 text-nota font-medium text-peligro">Anuncio rechazado.</p> : null}
      {receipts?.length ? <section className="mb-6 space-y-2 rounded-[0.75rem] bg-tarjeta p-4">
        <h2 className="etiqueta text-meta text-arena">Comprobantes privados de servicio</h2>
        {receipts.map(({ service_id }) => <p key={service_id} className="text-nota">
          <a className="underline underline-offset-4" href={`/api/account/service-receipt/${service_id}`}>Descargar comprobante {richService.data?.find(record => record.id === service_id)?.description}</a>
        </p>)}
      </section> : null}
      <header className="border-b border-linea pb-7">
        <StatusLabel status={listing.status} />
        <h1 className="mt-3 titulo text-titulo-s md:text-titulo-m">{listing.title}</h1>
        {listing.folio ? <p className="text-meta text-arena">{listing.folio}</p> : null}
        <div className="mt-4 rounded-[0.75rem] bg-tarjeta p-4"><p className="etiqueta text-meta text-arena">Propietario</p><p className="mt-1 font-medium">{listing.owner?.username ? `@${listing.owner.username}` : "Usuario sin username"}</p>{listing.owner?.display_name ? <p>{listing.owner.display_name}</p> : null}<div className="mt-2 flex flex-wrap gap-3 text-nota"><Link href={`/staff/usuarios/${listing.owner_id}`} className="underline underline-offset-4">Ver usuario en staff</Link>{listing.owner?.username ? <Link href={`/u/${listing.owner.username}`} className="underline underline-offset-4">Ver perfil público</Link> : null}</div></div>
        <div className="mt-6 flex flex-wrap items-center gap-3">{reviewControl}{autoaprobar ? <Autoaprobacion listingId={id} /> : null}</div>
      </header>
      {listing.status === "published" || listing.status === "paused" ? <ListingPublicationControls listingId={id} status={listing.status} returnView={returnView} /> : null}
      {decide ? <ReviewDecisionForm listingId={id} returnView={returnView} /> : null}
      {listing.status === "published" ? (
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href={`/autos/${id}`} className="inline-flex min-h-12 items-center rounded-full bg-hueso px-5 text-nota font-medium text-noche">Ver publicación pública</Link>
          {/* Solo interfaz: mensaje para avisarle al vendedor, con su folio y el link público. */}
          {listing.folio ? <CopyButton variant="secondary" className="min-h-12" text={publishedMessage(listing.folio, `${getPublicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/autos/${id}`)} /> : null}
        </div>
      ) : null}
      <div className="mt-8"><ListingPhotoGallery photos={photos} /></div>
      <section className="mt-10 border-t border-linea pt-7">
        <h2 className="text-guia font-medium text-hueso">El auto</h2>
        <div className="mt-3"><Datos campos={[
          ["Marca", listing.brands?.name], ["Modelo", listing.models?.name], ["Variante", listing.variant], ["Año", listing.year],
          ["Precio", listing.price_mxn === null ? null : formatMxn(listing.price_mxn)], ["Kilometraje", listing.mileage_km === null ? null : `${listing.mileage_km.toLocaleString("es-MX")} km`],
          ["Ubicación", [listing.city, listing.state_region].filter(Boolean).join(", ")], ["Color exterior", listing.exterior_color], ["Color interior", listing.interior_color],
          ["Carrocería", listing.body_style], ["Transmisión", listing.transmission], ["Tracción", listing.drivetrain], ["Combustible", listing.fuel_type], ["Motor", listing.engine],
        ]} /></div>
      </section>
      <section className="mt-10 border-t border-linea pt-7">
        <h2 className="text-guia font-medium text-hueso">Historia</h2>
        <div className="mt-3"><Datos columnas={false} campos={[
          ["Descripción", listing.owner_description], ["Cómo llegó a su dueño", listing.ownership_history], ["Motivo de venta", listing.sale_reason], ["Para qué lo usa", listing.usage_history], ["Mantenimiento", listing.maintenance_history],
        ]} /></div>
      </section>
      <section className="mt-10 border-t border-linea pt-7">
        <h2 className="text-guia font-medium text-hueso">Ficha enriquecida</h2>
        <div className="mt-3"><Datos campos={[
          ["VIN/NIV completo (staff)", richOwnership.data?.vin],
          ["Suyo desde", [richOwnership.data?.owned_since_month, richOwnership.data?.owned_since_year].filter(Boolean).join("/")],
          ["Dueños conocidos", richOwnership.data?.known_owner_count === "unknown" ? null : richOwnership.data?.known_owner_count === "nose" ? "No sabe" : richOwnership.data?.known_owner_count],
          ["Originalidad", richOwnership.data?.originality_status === "unknown" ? null : ORIGINALITY_LABELS[richOwnership.data?.originality_status] ?? richOwnership.data?.originality_status],
          ["Notas de propiedad", richOwnership.data?.ownership_notes],
          ...camposDeFila(richDocumentation.data),
        ]} /></div>
        <Seccion titulo="Equipamiento"><Chips items={(richEquipment.data ?? []).sort((x, y) => x.sort_order - y.sort_order).map((item) => String(item.name))} /></Seccion>
        <Seccion titulo="Modificaciones"><Partes items={richMods.data ?? []} tipo="modification" photos={photos} detailPhotos={detailPhotos.data ?? []} /></Seccion>
        <Seccion titulo="Defectos"><Partes items={richFlaws.data ?? []} tipo="flaw" photos={photos} detailPhotos={detailPhotos.data ?? []} /></Seccion>
        <Seccion titulo="Servicios">
          {(richService.data ?? []).length ? <ul className="mt-3 grid gap-2">{(richService.data ?? []).map((item) => (
            <li key={item.id} className="rounded-[0.75rem] border border-linea bg-tarjeta p-3.5">
              <p className="text-cuerpo text-hueso">{item.description}</p>
              <p className="etiqueta mt-1 text-meta text-arena">{[item.service_date ? formatDate(item.service_date) : "Sin fecha", item.mileage_km ? `${Number(item.mileage_km).toLocaleString("es-MX")} km` : "", item.document_available ? "Con comprobante" : ""].filter(Boolean).join(" · ")}</p>
            </li>
          ))}</ul> : <p className="mt-2 text-nota text-arena">Sin datos.</p>}
        </Seccion>
        <Seccion titulo="Incluido con la venta"><Chips items={(richIncluded.data ?? []).map((item) => [item.name, item.description].filter(Boolean).join(": "))} /></Seccion>
        <Seccion titulo="Videos">
          {subido ? <VideoRevision listingId={id} status={String(subido.status)} /> : null}
          {enlaces.length ? <ul className="mt-3 grid gap-2">{enlaces.map((item) => (
            <li key={item.id}>{typeof item.external_url === "string" && /^https:\/\/(www\.)?(youtube\.com|youtu\.be|vimeo\.com)\//i.test(item.external_url)
              ? <a href={item.external_url} target="_blank" rel="noopener noreferrer" className="break-all text-nota text-hueso underline underline-offset-4">Ver video: {richValueLabel("video_type", item.type)} · {item.external_url}</a>
              : <span className="text-nota text-arena">Enlace no válido</span>}</li>
          ))}</ul> : subido ? null : <p className="mt-2 text-nota text-arena">Sin datos.</p>}
        </Seccion>
      </section>
      <section className="mt-10 border-t border-linea pt-7">
        <h2 className="text-guia font-medium">Decisiones</h2>
        {(decisions.data ?? []).length ? <ol className="mt-4 space-y-3">{(decisions.data ?? []).map((item) => { const reviewer = item.reviewer as unknown as { display_name: string | null; username: string | null } | null; return <li key={item.id} className="border-l-2 border-acento pl-4"><strong>{item.decision === "approved" ? "Aprobado y publicado" : LISTING_STATUS_LABELS[item.decision as ListingStatus]}</strong>{item.message ? <p className="mt-1 whitespace-pre-wrap">{item.message}</p> : null}<p className="etiqueta mt-1 text-meta text-arena">{reviewer?.username ? `@${reviewer.username}` : reviewer?.display_name || "Staff"} · {formatDate(item.created_at)}</p></li>; })}</ol> : <p className="mt-3 text-arena">Sin decisiones todavía.</p>}
      </section>
      <section className="mt-10 border-t border-linea pt-7">
        <h2 className="text-guia font-medium">Declaraciones</h2>
        {attestation ? <ul className="mt-4 space-y-2 text-nota"><li>✓ Propietario o autorizado para vender</li><li>✓ Información veraz</li><li>✓ Modificaciones y problemas declarados</li><li>✓ Documentación legal disponible</li><li className="text-arena">Versión {attestation.attestation_version} · {formatDate(attestation.created_at)}</li></ul> : <p className="mt-3 text-peligro">No se encontró la instantánea de envío.</p>}
      </section>
      <section className="mt-10 border-t border-linea pt-7">
        <h2 className="text-guia font-medium">Auditoría post-publicación</h2>
        {(publicationEvents.data ?? []).length ? <ol className="mt-4 space-y-3">{((publicationEvents.data ?? []) as unknown as PublicationEvent[]).map((event) => <li key={event.id} className="border-l-2 border-linea pl-4 text-nota"><strong>{event.action === "paused" ? "Publicación pausada" : event.action === "resumed" ? "Publicación reanudada" : "Regresó a revisión"}</strong>{event.reason ? <p className="mt-1 whitespace-pre-wrap">{event.reason}</p> : null}<p className="mt-1 text-arena">{event.actor?.username ? `@${event.actor.username}` : event.actor?.display_name || "Staff"} · {formatDate(event.created_at)}</p></li>)}</ol> : <p className="mt-3 text-arena">Sin acciones post-publicación.</p>}
      </section>
      <section className="mt-10 border-t border-linea pt-7">
        <h2 className="text-guia font-medium">Historial de estados</h2>
        <ol className="mt-4 space-y-3">{((history.data ?? []) as unknown as HistoryItem[]).map((item) => <li key={item.id} className="border-l-2 border-linea pl-4 text-nota"><strong>{LISTING_STATUS_LABELS[item.from_status as ListingStatus] ?? item.from_status} → {LISTING_STATUS_LABELS[item.to_status as ListingStatus] ?? item.to_status}</strong><br /><span className="text-arena">{item.actor?.display_name || "Usuario"} · {formatDate(item.created_at)}</span>{item.review_note ? <><br /><span className="text-hueso">{item.review_note}</span></> : null}</li>)}</ol>
      </section>
      {barra ? (
        <div className="sticky bottom-0 z-30 -mx-5 mt-10 border-t border-linea bg-noche/95 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:mx-0 md:rounded-t-[1rem] md:border-x">
          <div className="flex flex-wrap items-center gap-3">{barra}</div>
        </div>
      ) : null}
    </article>
  );
}
