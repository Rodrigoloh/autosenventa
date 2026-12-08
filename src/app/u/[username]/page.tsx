import { hasRequiredRole } from "@/lib/auth-policy";
/* eslint-disable @next/next/no-img-element -- portada: variante del pipeline o la foto firmada de su anuncio más reciente */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AtSign, MapPin } from "lucide-react";
import { ProfileAvatar } from "@/components/profile/profile-avatar";
import { PublicListingGrid } from "@/components/public-listing-grid";
import { focusRing } from "@/components/ui/styles";
import { usernameSchema } from "@/lib/auth-validation";
import { getViewer } from "@/lib/auth";
import { getPublishedListings } from "@/lib/public-marketplace";
import { BADGE_LABELS, coverFallback, memberSinceLabel, toPublicProfile } from "@/lib/public-profile";
import { getFoundingSeller } from "@/lib/seller-access-server";
import { siteConfig } from "@/lib/site-config";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

type BaseProfile = { username: string; display_name: string | null; joined_at: string };
type ProfileListing = { id: string };

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const username = (await params).username;
  return { title: `@${username}`, description: `Autos publicados por @${username} en DRVN.` };
}

export default async function PublicProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const parsed = usernameSchema.safeParse((await params).username);
  if (!parsed.success) notFound();
  const supabase = await createClient();
  const [profileResult, listingsResult, viewer] = await Promise.all([
    supabase.rpc("get_public_profile", { target_username: parsed.data }).maybeSingle(),
    supabase.rpc("get_public_profile_listings", { target_username: parsed.data }),
    getViewer(),
  ]);
  if (!profileResult.data) notFound();
  const base = profileResult.data as BaseProfile;
  const staffProfile = viewer && hasRequiredRole(viewer, ["staff", "admin"])
    ? await supabase.from("profiles").select("id").eq("username", base.username).maybeSingle()
    : null;
  const ids = ((listingsResult.data ?? []) as ProfileListing[]).map((listing) => listing.id);
  // El orden lo da la consulta del perfil; getPublishedListings no lo garantiza.
  const summaries = new Map((ids.length ? await getPublishedListings(ids) : []).map((listing) => [listing.id, listing]));
  const listings = ids.flatMap((id) => { const listing = summaries.get(id); return listing ? [listing] : []; });
  // Adaptador hasta BR-25: lo que no existe queda en null. DRVN_MOCK_PROFILE=1 solo en local, para capturas.
  const profile = toPublicProfile(base, listings.length, process.env.DRVN_MOCK_PROFILE === "1");
  // Insignia de BR-24 (programa de acceso). Con el programa apagado, getFoundingSeller devuelve false.
  if (!profile.badges.includes("founder") && await getFoundingSeller(profile.username)) profile.badges.push("founder");
  const cover = profile.cover?.[2400] ?? coverFallback(listings);
  const isOwner = siteConfig.features.profileEditing && viewer?.username === profile.username;

  return (
    <main data-fondo="noche" className="min-w-0 flex-1 bg-noche text-cuerpo text-hueso scheme-dark">
      {staffProfile?.data ? (
        <aside aria-label="Navegación staff" className="mx-auto mt-4 flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 text-nota lg:px-8">
          <span className="text-arena">Vista pública</span>
          <Link href={`/staff/usuarios/${staffProfile.data.id}`} className={cn("underline underline-offset-4", focusRing)}>Abrir perfil en staff</Link>
        </aside>
      ) : null}

      {/* Portada 3:1 con degradado hacia noche. Respaldo: su anuncio más reciente o el fondo de nivel. */}
      <div className="mx-auto max-w-7xl lg:px-8 lg:pt-6">
        <div className="relative aspect-[3/1] min-h-40 overflow-hidden bg-[linear-gradient(160deg,var(--color-nivel-inventario),var(--color-noche))] lg:rounded-[1.25rem]">
          {cover ? <img src={cover} alt="" className={cn("size-full object-cover", !profile.cover && "opacity-70")} /> : null}
          <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-noche via-noche/30 to-transparent" />
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <header className="relative -mt-14 flex flex-col gap-5 lg:-mt-20 lg:flex-row lg:items-end lg:gap-8 lg:px-8">
          <ProfileAvatar profile={profile} size={128} className="lg:size-40!" />
          <div className="min-w-0 flex-1 lg:pb-2">
            {profile.badges.length ? (
              <ul aria-label="Insignias" className="mb-2.5 flex flex-wrap gap-2">
                {profile.badges.map((badge) => <li key={badge} className="antetitulo text-acento">{BADGE_LABELS[badge]}</li>)}
              </ul>
            ) : null}
            <h1 className="titulo text-[clamp(2rem,6vw,3.25rem)] leading-[1.02] tracking-[-0.04em] [overflow-wrap:anywhere]">
              {profile.displayName ? <><span className="block">{profile.displayName}</span>{" "}<span className="mt-1 block text-guia tracking-[-0.01em] text-arena">@{profile.username}</span></> : <>@{profile.username}</>}
            </h1>
            <ul className="etiqueta mt-3.5 flex flex-wrap gap-x-5 gap-y-1.5 text-meta text-tabaco">
              {profile.city ? <li className="flex items-center gap-1.5"><MapPin className="size-3.5" aria-hidden="true" />{profile.city.label}</li> : null}
              <li>Miembro desde {memberSinceLabel(profile.memberSince)}</li>
            </ul>
          </div>
          {/* Cifras en DM Mono. «Vendidos» aparece cuando exista BR-22. */}
          <dl className="flex gap-8 border-t border-linea pt-4 lg:border-0 lg:pt-0 lg:pb-2">
            <div><dt className="etiqueta text-meta text-tabaco">Publicados</dt><dd className="etiqueta mt-1 text-titulo-xs text-hueso">{profile.counts.published}</dd></div>
            {profile.counts.sold !== null ? <div><dt className="etiqueta text-meta text-tabaco">Vendidos</dt><dd className="etiqueta mt-1 text-titulo-xs text-hueso">{profile.counts.sold}</dd></div> : null}
          </dl>
        </header>

        {profile.bio || profile.instagram || isOwner ? (
          <div className="mt-7 grid max-w-[62ch] gap-3 lg:px-8">
            {profile.bio ? <p className="text-guia leading-relaxed text-arena">{profile.bio}</p> : null}
            {profile.instagram ? (
              <a href={`https://www.instagram.com/${profile.instagram}/`} target="_blank" rel="noopener noreferrer nofollow"
                className={cn("inline-flex w-fit items-center gap-1.5 text-nota text-hueso underline decoration-hueso/40 underline-offset-4 hover:decoration-hueso", focusRing)}>
                <AtSign className="size-4 text-acento" aria-hidden="true" />{profile.instagram}<span className="sr-only"> en Instagram (abre en otra pestaña)</span>
              </a>
            ) : null}
            {isOwner ? <Link href="/cuenta?editar=1" className={cn("w-fit text-nota text-arena underline underline-offset-4 hover:text-hueso", focusRing)}>Editar mi perfil</Link> : null}
          </div>
        ) : null}

        <section aria-labelledby="perfil-anuncios" className="py-14 lg:py-16">
          <p className="antetitulo pb-2.5 text-acento">Sus autos</p>
          <h2 id="perfil-anuncios" className="titulo mb-7 text-titulo-s">Publicados</h2>
          {listings.length ? <PublicListingGrid listings={listings} /> : <p className="border-y border-linea py-10 text-arena">Este usuario todavía no tiene autos publicados.</p>}
        </section>
        {/* Vendidos aparte: llega con BR-22 (el contrato de BR-25 ya trae el conteo). */}
      </div>
    </main>
  );
}
