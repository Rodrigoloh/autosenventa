import { ExploreGrid } from "@/components/home-desktop/explore-grid";
import { FeaturedRow } from "@/components/home-desktop/featured-row";
import { RecentRow } from "@/components/home-desktop/recent-row";
import { HeroRotator } from "@/components/home-desktop/hero-rotator";
import { ExploreLevels, type ExploreTab } from "@/components/home-mobile/explore-levels";
import { FeaturedCarousel } from "@/components/home-mobile/featured-carousel";
import { WeekCar } from "@/components/home-mobile/week-car";
import { matchesExplore } from "@/lib/explore";
import { getHomeEditorialSelection } from "@/app/editorial/actions";
import { createEditorialHomePicks, loadHomePicks } from "@/lib/home-picks";
import type { ExploreCounts } from "@/lib/marketplace-filters";
import { readExploreCounts } from "@/lib/marketplace-queries";
import { getPublishedListings, type PublicListingSummary } from "@/lib/public-marketplace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [listings, counts] = await Promise.all([getPublishedListings(), readExploreCounts({})]);
  // Selección editorial (BR-19), estricta a propósito: no se rellena con otros anuncios.
  // Si la RPC falla, la home no se cae: queda sin selección y esas secciones se ocultan.
  const selection = await getHomeEditorialSelection().catch(() => ({ weekly: null, premium: [], featured: [] }));
  const picks = await loadHomePicks(createEditorialHomePicks(selection));
  const tabs = exploreTabs(counts, listings);
  return (
    <main className="public-shell min-w-0 flex-1">
      <div className="hidden lg:block">
      <h1 className="sr-only">Autos interesantes, publicados por sus propietarios</h1>
      {picks.hero.length ? <HeroRotator weekly={picks.weekly} premium={picks.premium} /> : <section className="grid min-h-[22rem] place-items-center px-5 text-center"><p className="titulo text-titulo-xs">Los próximos autos están por llegar.</p></section>}
      {picks.featured.length ? <FeaturedRow listings={picks.featured} /> : null}
      <ExploreGrid tabs={tabs} />
      {listings.length ? <RecentRow listings={[...listings].sort((x, y) => new Date(y.publishedAt ?? 0).getTime() - new Date(x.publishedAt ?? 0).getTime()).slice(0, 4)} /> : null}
      </div>
      <div className="lg:hidden">
        <h1 className="sr-only">Autos interesantes, publicados por sus propietarios</h1>
        {picks.weekly ? <WeekCar listing={picks.weekly} /> : <section data-nivel="semana" className="grid min-h-[22rem] place-items-center px-5 text-center"><h1 className="titulo text-titulo-xs">Los próximos autos están por llegar.</h1></section>}
        {picks.mobileFeatured.length ? <FeaturedCarousel listings={picks.mobileFeatured} premiumIds={picks.premium.map((listing) => listing.id)} /> : null}
        <ExploreLevels tabs={tabs} />
      </div>
    </main>
  );
}

/** Los conteos de BR-17 cubren todo el catálogo. Las fotos ilustran cada fila. */
function exploreTabs(counts: ExploreCounts, listings: PublicListingSummary[]): ExploreTab[] {
  const photo = (filter: Parameters<typeof matchesExplore>[1]) => listings.find((listing) => listing.photos[0]?.url && matchesExplore(listing, filter))?.photos[0]?.url ?? null;
  const rows = (facet: "style" | "budget" | "era", param: string) =>
    counts[facet].filter((row) => row.count > 0)
      .map((row) => ({ ...row, href: `/autos?${new URLSearchParams({ [param]: row.key })}`, photo: photo({ [facet]: row.key }) }));
  return [
    { key: "estilo", label: "Estilo", rows: rows("style", "estilo") },
    { key: "presupuesto", label: "Presupuesto", rows: rows("budget", "presupuesto") },
    { key: "epoca", label: "Época", rows: rows("era", "epoca") },
  ];
}
