import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { requireUser } from "@/lib/auth";
import { ContinueDraftLink } from "@/components/publish/continue-draft-link";
import { ScoreRing } from "@/components/publish/score";
import { getListingCompleteness } from "@/lib/listing-quality";
import { formatDate, formatMxn } from "@/lib/listing-display";
import { EDITABLE_LISTING_STATUSES } from "@/lib/listing-validation";
import { createClient } from "@/lib/supabase/server";
import { StatusLabel } from "@/components/status-label";
import { sellerAccessAdapter } from "@/lib/seller-access-server";
import { siteConfig } from "@/lib/site-config";
import type { ListingStatus } from "@/lib/constants";

export const dynamic = "force-dynamic";

type DashboardListing = Record<string, unknown> & {
  id: string; title: string; folio: string | null; variant: string | null; year: number | null; price_mxn: string | number | null;
  status: ListingStatus; updated_at: string; brands: { name: string } | null; models: { name: string } | null;
};

type PostPublicationEvent = {
  listing_id: string; action: "paused" | "resumed" | "returned_to_review"; reason: string | null; created_at: string;
};

export default async function ListingsPage() {
  const viewer = await requireUser();
  const supabase = await createClient();
  const [{ data, error }, { data: eventsData }] = await Promise.all([
    supabase.from("listings").select(
      "id,title,folio,category_id,brand_id,model_id,variant,year,price_mxn,mileage_km,city,state_region,exterior_color,interior_color,body_style,transmission,drivetrain,fuel_type,engine,owner_description,ownership_history,maintenance_history,sale_reason,status,last_step,updated_at,brands(name),models(name)",
    ).eq("owner_id", viewer.id).order("updated_at", { ascending: false }),
    supabase.rpc("get_owner_post_publication_events"),
  ]);

  if (error) return (
    <section>
      <h1 className="text-4xl titulo">Mis anuncios</h1>
      <div role="alert" className="mt-8 border-l-4 border-peligro/40 bg-transparent p-5">
        <p className="font-bold">No pudimos cargar tus anuncios.</p>
        <p className="mt-1 text-sm text-arena">Recarga la página. Si el problema continúa, inténtalo más tarde.</p>
      </div>
    </section>
  );

  const listings = (data ?? []) as unknown as DashboardListing[];
  const latestEvents = new Map<string, PostPublicationEvent>();
  for (const event of (eventsData ?? []) as PostPublicationEvent[]) {
    if (!latestEvents.has(event.listing_id)) latestEvents.set(event.listing_id, event);
  }
  // Cupo semanal (BR-24, acordado): el anuncio no se rechaza, queda en fila para la semana siguiente.
  const queueResult = siteConfig.features.sellerAccess ? await sellerAccessAdapter().getWeeklyQueue(listings.filter((listing) => ["submitted", "in_review"].includes(listing.status)).map((listing) => listing.id)) : null;
  const queued = new Map((queueResult?.ok ? queueResult.data : []).map((entry) => [entry.listingId, entry]));
  // Puntaje de BR-28 calculado en el servidor desde lo guardado. Un error deja el anillo sin mostrar.
  const scores = new Map(await Promise.all(listings.map(async (listing) => [listing.id, await getListingCompleteness(listing.id).then((result) => result.score, () => undefined)] as const)));
  if (!listings.length) return <EmptyState title="Tu primer anuncio empieza aquí." description="Ten tus fotos a la mano; toma unos 20 minutos." href="/cuenta/anuncios/nuevo" action="Publicar mi auto" />;

  return (
    <section>
      <div className="flex flex-col gap-5 border-b pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="antetitulo text-acento">Cuenta</p><h1 className="mt-2 text-4xl titulo">Mis anuncios</h1></div>
        <Link href="/cuenta/anuncios/nuevo" className="inline-flex min-h-11 items-center justify-center bg-hueso px-5 py-3 text-sm font-bold text-noche hover:bg-hueso/90 rounded-full">Crear anuncio</Link>
      </div>
      <div className="divide-y">
        {listings.map((listing) => {
          const editable = EDITABLE_LISTING_STATUSES.includes(listing.status as (typeof EDITABLE_LISTING_STATUSES)[number]);
          const score = scores.get(listing.id);
          const event = latestEvents.get(listing.id);
          return (
            <article key={listing.id} className="grid gap-5 py-7 lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusLabel status={listing.status} />
                  {queued.has(listing.id) ? <span className="etiqueta text-xs text-arena">En fila para la próxima semana</span> : null}
                </div>
                <h2 className="mt-3 text-2xl titulo">{listing.title}</h2>
                {listing.folio ? <p className="text-meta text-arena">{listing.folio}</p> : null}
                <p className="mt-1 text-sm text-arena">{[listing.brands?.name, listing.models?.name, listing.variant, listing.year].filter(Boolean).join(" · ") || "Vehículo por identificar"}</p>
                <p className="mt-3 font-bold">{formatMxn(listing.price_mxn)}</p>
                {(editable || listing.status === "published") && score !== undefined ? <ScoreRing score={score} className="mt-3" /> : null}
                <p className="mt-3 text-xs text-tabaco">Actualizado {formatDate(listing.updated_at)}</p>
                {queued.has(listing.id) ? <p className="mt-3 text-sm text-arena">Esta semana se llenó el cupo de nuevas publicaciones. Tu anuncio quedó en fila y se publica a partir del {formatDate(queued.get(listing.id)!.opensAt)}; no tienes que hacer nada.</p> : null}
                {listing.status === "paused" ? <><p className="mt-3 font-bold text-arena">Tu anuncio no está visible actualmente.</p>{event?.reason ? <p className="mt-1 whitespace-pre-wrap text-sm text-arena">{event.reason}</p> : null}</> : null}
                {listing.status === "in_review" && event?.action === "returned_to_review" ? <><p className="mt-3 font-bold text-arena">Tu anuncio regresó a revisión.</p><p className="mt-1 text-sm text-arena">El equipo está revisando nuevamente la publicación.</p>{event.reason ? <p className="mt-1 whitespace-pre-wrap text-sm text-arena">{event.reason}</p> : null}</> : null}
                {listing.status === "published" && event?.action === "resumed" ? <p className="mt-3 font-bold text-hueso">Tu anuncio está nuevamente visible en el marketplace.</p> : null}
              </div>
              <div className="flex flex-wrap gap-2 lg:justify-end">
                {editable ? <ContinueDraftLink listingId={listing.id} lastStep={typeof listing.last_step === "number" ? listing.last_step : null} /> : <span className="px-1 py-2 text-sm font-semibold text-tabaco">No editable</span>}
                {listing.status === "rejected" ? <Link href={`/cuenta/anuncios/${listing.id}/vista-previa`} className="px-4 py-2 text-sm font-bold text-peligro hover:text-noche underline-offset-4 hover:underline">Ver motivo</Link> : null}
                {listing.status === "changes_requested" ? <Link href={`/cuenta/anuncios/${listing.id}/vista-previa`} className="px-4 py-2 text-sm font-bold text-arena hover:text-noche underline-offset-4 hover:underline">Ver mensaje</Link> : null}
                {listing.status === "published" ? <Link href={`/autos/${listing.id}`} className="bg-hueso px-4 py-2 text-sm font-bold text-noche rounded-full">Ver publicación</Link> : <Link href={`/cuenta/anuncios/${listing.id}/vista-previa`} className="px-4 py-2 text-sm font-bold hover:text-acento underline-offset-4 hover:underline">{listing.status === "rejected" ? "Ver detalle" : "Vista previa"}</Link>}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
