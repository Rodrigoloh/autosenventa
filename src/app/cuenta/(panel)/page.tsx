import Link from "next/link";
import { getMyProfile, getPublicProfile } from "@/app/public-profile/actions";
import { CompleteProfileForm } from "@/components/complete-profile-form";
import { DatosPrivados, PerfilCuenta } from "@/components/profile/perfil-cuenta";
import { getPublishedListings } from "@/lib/public-marketplace";
import { coverFallback, toPublicProfile, type PublicProfile } from "@/lib/public-profile";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/listing-display";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type AccountUpdate = {
  id: string;
  title: string;
  status: "changes_requested" | "in_review" | "published" | "paused" | "rejected";
};

type ReviewDecision = {
  listing_id: string;
  created_at: string;
};

type PostPublicationEvent = {
  listing_id: string;
  action: "paused" | "resumed" | "returned_to_review";
  reason: string | null;
  created_at: string;
};

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ editar?: string }> }) {
  const viewer = await requireUser();
  const supabase = await createClient();
  const editar = (await searchParams).editar === "1";
  const perfil = viewer.username ? await loadPerfil(viewer.username, viewer.display_name, supabase) : null;
  const [{ data: updatesData }, { data: eventsData }] = await Promise.all([
    supabase.from("listings").select("id,title,status").eq("owner_id", viewer.id)
      .in("status", ["changes_requested", "in_review", "published", "paused", "rejected"])
      .order("updated_at", { ascending: false }),
    supabase.rpc("get_owner_post_publication_events"),
  ]);
  const latestEvents = new Map<string, PostPublicationEvent>();
  for (const event of (eventsData ?? []) as PostPublicationEvent[]) {
    if (!latestEvents.has(event.listing_id)) latestEvents.set(event.listing_id, event);
  }
  const updates = ((updatesData ?? []) as AccountUpdate[]).filter((listing) =>
    listing.status !== "in_review" || latestEvents.get(listing.id)?.action === "returned_to_review");
  const { data: decisionsData } = updates.length
    ? await supabase
      .from("listing_review_decisions")
      .select("listing_id,created_at")
      .in("listing_id", updates.map((listing) => listing.id))
      .order("created_at", { ascending: false })
    : { data: [] as ReviewDecision[] };
  const decisionDates = new Map<string, string>();
  for (const decision of (decisionsData ?? []) as ReviewDecision[]) {
    if (!decisionDates.has(decision.listing_id)) decisionDates.set(decision.listing_id, decision.created_at);
  }

  return <>
    {perfil ? <PerfilCuenta {...perfil} startEditing={editar} /> : (
      <>
        <p className="antetitulo text-acento">Cuenta</p>
        <h1 className="mt-3 text-4xl titulo">Hola{viewer.display_name ? `, ${viewer.display_name}` : ""}</h1>
        <p className="mt-4 text-arena">Elige tu nombre de usuario para tener perfil público.</p>
        <CompleteProfileForm />
      </>
    )}
    <DatosPrivados email={viewer.email ?? null} role={viewer.role} />
    <section className="mt-10 border-t pt-8" aria-labelledby="listing-updates-heading">
      <h2 id="listing-updates-heading" className="text-2xl titulo">Actualizaciones de tus anuncios</h2>
      {updates.length ? (
        <div className="mt-5 divide-y border-y">
          {updates.map((listing) => {
            const decisionDate = decisionDates.get(listing.id);
            const event = latestEvents.get(listing.id);
            const title = listing.status === "changes_requested" ? "Tu anuncio requiere cambios."
              : listing.status === "paused" ? "Publicación pausada"
                : listing.status === "in_review" ? "Tu anuncio regresó a revisión."
                  : listing.status === "published" ? "Tu anuncio ya está publicado."
                    : "Tu anuncio fue rechazado.";
            return (
              <article key={listing.id} className="py-5">
                <p className="font-black">{title}</p>
                <p className="mt-1 text-sm font-semibold text-arena">{listing.title}</p>
                {listing.status === "published" ? <p className="mt-2 text-sm text-arena">{event?.action === "resumed" ? "Tu anuncio está nuevamente visible en el marketplace." : "Tu anuncio ya está visible en el marketplace."}</p> : null}
                {listing.status === "paused" ? <p className="mt-2 text-sm text-arena">Tu anuncio no está visible actualmente.</p> : null}
                {listing.status === "in_review" ? <p className="mt-2 text-sm text-arena">El equipo está revisando nuevamente la publicación.</p> : null}
                {(listing.status === "paused" || listing.status === "in_review") && event?.reason ? <p className="mt-2 whitespace-pre-wrap text-sm">{event.reason}</p> : null}
                {event && ["paused", "in_review", "published"].includes(listing.status) ? <p className="mt-2 text-xs text-tabaco">Actualización del {formatDate(event.created_at)}</p> : decisionDate ? <p className="mt-2 text-xs text-tabaco">Decisión del {formatDate(decisionDate)}</p> : null}
                <Link href={listing.status === "published" ? `/autos/${listing.id}` : `/cuenta/anuncios/${listing.id}/${listing.status === "changes_requested" ? "editar" : "vista-previa"}`} className="mt-3 inline-flex min-h-11 items-center font-bold underline">
                  {listing.status === "changes_requested" ? "Editar y corregir" : listing.status === "published" ? "Ver publicación" : listing.status === "rejected" ? "Ver motivo" : "Ver detalle"}
                </Link>
              </article>
            );
          })}
        </div>
      ) : <p className="mt-4 text-sm text-arena">No tienes actualizaciones de revisión pendientes.</p>}
    </section>
    <div className="mt-8 flex flex-wrap gap-3">
      <Link href="/cuenta/anuncios" className="bg-hueso px-5 py-3 text-sm font-bold text-noche hover:bg-hueso/90 rounded-full">Mis anuncios</Link>
    </div>
  </>;
}

/**
 * Perfil para Mi cuenta: lo mismo que ve el público (BR-25) y los valores actuales para el modo edición.
 * Si la parte de BR-25 falla, la cuenta no se cae: muestra el perfil básico (nombre y @username).
 */
async function loadPerfil(username: string, displayName: string | null, supabase: Awaited<ReturnType<typeof createClient>>) {
  const [publico, propio, ids] = await Promise.all([
    getPublicProfile(username).catch(() => null),
    getMyProfile().catch(() => null),
    supabase.rpc("get_public_profile_listings", { target_username: username }).then(({ data }) => ((data ?? []) as { id: string }[]).map((row) => row.id), () => []),
  ]);
  const listings = ids.length ? await getPublishedListings(ids).catch(() => []) : [];
  const profile: PublicProfile = publico ?? toPublicProfile({ username, display_name: displayName, joined_at: new Date().toISOString() }, listings.length);
  return {
    profile,
    cover: profile.cover?.[2400] ?? coverFallback(listings),
    editInitial: {
      avatar: profile.avatar?.[192] ?? null,
      cover: profile.cover?.[1200] ?? null,
      bio: propio?.bio ?? profile.bio ?? "",
      instagram: propio?.instagram ?? profile.instagram ?? "",
      city: profile.city,
    },
  };
}
