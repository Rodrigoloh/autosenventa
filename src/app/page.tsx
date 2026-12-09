import { ExploreGrid } from "@/components/home-desktop/explore-grid";
import { FeaturedRow } from "@/components/home-desktop/featured-row";
import { RecentFeed } from "@/components/home/recent-feed";
import { HeroRotator } from "@/components/home-desktop/hero-rotator";
import { ExploreLevels, type ExploreTab } from "@/components/home-mobile/explore-levels";
import { FeaturedCarousel } from "@/components/home-mobile/featured-carousel";
import { WeekCar } from "@/components/home-mobile/week-car";
import { matchesExplore } from "@/lib/explore";
import { exploreImagePath, exploreImageSlug } from "@/lib/explore-images";
import { getHomeEditorialSelection } from "@/app/editorial/actions";
import { createEditorialHomePicks, featuredWithFill, heroFallback, loadHomePicks } from "@/lib/home-picks";
import Link from "next/link";
import { getRecentPage } from "@/app/recent-actions";
import { EMPTY_RECENT_FILTERS } from "@/lib/recent-feed";
import { preload } from "react-dom";
import { buttonVariants } from "@/components/ui/button-variants";
import type { ExploreCounts } from "@/lib/marketplace-filters";
import { readExploreCounts } from "@/lib/marketplace-queries";
import { getPublishedListings, type PublicListingSummary } from "@/lib/public-marketplace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [listings, counts, recent] = await Promise.all([
    getPublishedListings(), readExploreCounts({}), getRecentPage(EMPTY_RECENT_FILTERS, 1).catch(() => ({ items: [], total: 0, hasMore: false })),
  ]);
  // Selección editorial (BR-19): define hero y badges; Destacados se completa con publicados (ver featuredWithFill).
  // Si la RPC falla, la home no se cae: queda sin selección y esas secciones se ocultan.
  const selection = await getHomeEditorialSelection().catch(() => ({ weekly: null, premium: [], featured: [] }));
  const picks = await loadHomePicks(createEditorialHomePicks(selection));
  const tabs = exploreTabs(counts, listings);
  // Sin Auto de la semana (p. ej. ningún anuncio llega al puntaje editorial), el hero no queda vacío si hay publicados.
  const fallback = picks.weekly ? null : heroFallback(picks, listings);
  // Destacados: editoriales primero; con menos de 3, relleno con los de mayor puntaje sin repetir el hero.
  const heroDesktop = picks.weekly ? picks.hero : fallback ? [fallback.listing, ...picks.premium] : [];
  const destacadosEscritorio = featuredWithFill(picks.featured, listings, heroDesktop.map((listing) => listing.id));
  const heroMovil = picks.weekly ?? fallback?.listing ?? null;
  const destacadosMovil = featuredWithFill(picks.mobileFeatured, listings, heroMovil ? [heroMovil.id] : []);
  // Escritorio y móvil se renderizan juntos y uno queda en display:none (fuera del árbol de accesibilidad).
  // Sus imágenes van con loading="lazy" para que la oculta no se descargue; la portada visible se precarga por media query.
  const portadaEscritorio = heroDesktop[0]?.photos[0]?.url;
  const portadaMovil = heroMovil?.photos[0]?.url;
  if (portadaEscritorio) preload(portadaEscritorio, { as: "image", fetchPriority: "high", media: "(min-width: 64rem)" });
  if (portadaMovil) preload(portadaMovil, { as: "image", fetchPriority: "high", media: "(max-width: 63.99rem)" });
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
      {picks.weekly ? <HeroRotator weekly={picks.weekly} premium={picks.premium} />
        : fallback ? <HeroRotator weekly={null} premium={[fallback.listing, ...picks.premium.filter((listing) => listing.id !== fallback.listing.id)]} badge={fallback.badge} />
        : sinAutos}
      {destacadosEscritorio.listings.length ? <FeaturedRow listings={destacadosEscritorio.listings} /> : null}
      <ExploreGrid tabs={tabs} />
      </div>
      <div className="lg:hidden">
        <h1 className="sr-only">Autos interesantes, publicados por sus propietarios</h1>
        {picks.weekly ? <WeekCar listing={picks.weekly} /> : fallback ? <WeekCar listing={fallback.listing} badge={fallback.badge} /> : sinAutos}
        {destacadosMovil.listings.length ? <FeaturedCarousel listings={destacadosMovil.listings} premiumIds={destacadosMovil.editorialIds} /> : null}
        <ExploreLevels tabs={tabs} />
      </div>
      {/* Una sola vez para escritorio y móvil: la lista crece con el scroll y no debe existir dos veces. */}
      {recent.items.length ? <RecentFeed initial={recent.items} initialHasMore={recent.hasMore} initialTotal={recent.total} /> : null}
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
