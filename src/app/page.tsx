import { ExploreGrid } from "@/components/home-desktop/explore-grid";
import { FeaturedRow } from "@/components/home-desktop/featured-row";
import { RecentFeed } from "@/components/home/recent-feed";
import { HeroCarousel } from "@/components/home/hero-carousel";
import { ExploreLevels, type ExploreTab } from "@/components/home-mobile/explore-levels";
import { FeaturedCarousel } from "@/components/home-mobile/featured-carousel";
import { matchesExplore } from "@/lib/explore";
import { exploreImagePath, exploreImageSlug } from "@/lib/explore-images";
import { getHomeEditorialSelection } from "@/app/editorial/actions";
import { createEditorialHomePicks, featuredWithFill, heroFromCards, heroLimit, heroSlides, loadHomePicks } from "@/lib/home-picks";
import Link from "next/link";
import { getRecentPage } from "@/app/recent-actions";
import { EMPTY_RECENT_FILTERS } from "@/lib/recent-feed";
import { buttonVariants } from "@/components/ui/button-variants";
import type { ExploreCounts } from "@/lib/marketplace-filters";
import { readExploreCounts } from "@/lib/marketplace-queries";
import { getPublishedListings, type PublicListingSummary } from "@/lib/public-marketplace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [listings, counts, recent] = await Promise.all([
    getPublishedListings(), readExploreCounts({}), getRecentPage(EMPTY_RECENT_FILTERS, null).catch(() => ({ items: [], total: 0, nextCursor: null })),
  ]);
  // Selección editorial (BR-19): define hero y badges; Destacados se completa con publicados (ver featuredWithFill).
  // Si la RPC falla, la home no se cae: queda sin selección y esas secciones se ocultan.
  const selection = await getHomeEditorialSelection().catch(() => ({ weekly: null, premium: [], featured: [], hero: undefined }));
  const picks = await loadHomePicks(createEditorialHomePicks(selection));
  const tabs = exploreTabs(counts, listings);
  // Hero: un auto distinto por slide (semana → editoriales → relleno por puntaje, máximo 5).
  // Destacados nunca repite un auto del hero, ni en escritorio ni en móvil.
  // BR-36: `selection.hero` ya viene ordenado (hasta 5). Vacío (p. ej. ningún publicado con foto) o ausente: selección local, para que el hero no quede vacío habiendo publicados.
  const limit = heroLimit(listings.filter((listing) => listing.photos.some((photo) => photo.url)).length);
  const hero = (selection.hero?.length ? heroFromCards(selection.hero, listings) : heroSlides(picks, listings)).slice(0, limit);
  const heroIds = hero.map((slide) => slide.listing.id);
  const destacadosEscritorio = featuredWithFill([...picks.premium, ...picks.featured], listings, heroIds);
  const destacadosMovil = featuredWithFill([...picks.premium, ...picks.featured], listings, heroIds, 6);
  // Escritorio y móvil se renderizan juntos y uno queda en display:none (fuera del árbol de accesibilidad).
  // Cada portada del hero usa <picture> con media (HeroCover): solo se descarga la del ancho visible, con prioridad alta.
  const sinAutos = (
    <section data-nivel="semana" className="grid min-h-[22rem] place-items-center px-5 text-center">
      <div className="space-y-5">
        <p className="titulo text-titulo-xs">Autos interesantes, publicados por sus propietarios.</p>
        <Link href="/cuenta/anuncios/nuevo" className={buttonVariants({ variant: "primary" })}>Publica tu auto</Link>
      </div>
    </section>
  );
  return (
    <main className="public-shell min-w-0 flex-1">
      <div className="hidden lg:block">
      <h1 className="sr-only">Autos interesantes, publicados por sus propietarios</h1>
      {hero.length ? <HeroCarousel slides={hero} para="escritorio" /> : sinAutos}
      {destacadosEscritorio.listings.length ? <FeaturedRow listings={destacadosEscritorio.listings} /> : null}
      <ExploreGrid tabs={tabs} />
      </div>
      <div className="lg:hidden">
        <h1 className="sr-only">Autos interesantes, publicados por sus propietarios</h1>
        {hero.length ? <HeroCarousel slides={hero} para="movil" /> : sinAutos}
        {destacadosMovil.listings.length ? <FeaturedCarousel listings={destacadosMovil.listings} premiumIds={destacadosMovil.editorialIds} /> : null}
        <ExploreLevels tabs={tabs} />
      </div>
      {/* Una sola vez para escritorio y móvil: la lista crece con el scroll y no debe existir dos veces. */}
      {recent.items.length ? <RecentFeed initial={recent.items} initialCursor={recent.nextCursor} initialTotal={recent.total} /> : null}
    </main>
  );
}

/** Los conteos de BR-17 cubren todo el catálogo. Las fotos ilustran cada fila. */
function exploreTabs(counts: ExploreCounts, listings: PublicListingSummary[]): ExploreTab[] {
  const photo = (filter: Parameters<typeof matchesExplore>[1]) => listings.find((listing) => listing.photos[0]?.url && matchesExplore(listing, filter))?.photos[0]?.url ?? null;
  const rows = (facet: "style" | "budget" | "era", param: string) =>
    counts[facet].filter((row) => row.count > 0)
      .map((row) => ({ ...row, image: exploreImagePath(exploreImageSlug(facet === "style" ? "estilo" : facet === "budget" ? "presupuesto" : "epoca", row.key)), href: `/autos?${new URLSearchParams({ [param]: row.key })}`, photo: photo({ [facet]: row.key }) }));
  return [
    { key: "estilo", label: "Estilo", rows: rows("style", "estilo") },
    { key: "presupuesto", label: "Presupuesto", rows: rows("budget", "presupuesto") },
    { key: "epoca", label: "Época", rows: rows("era", "epoca") },
  ];
}
