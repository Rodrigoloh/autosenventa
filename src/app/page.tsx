import Link from "next/link";
import { FeaturedListings } from "@/components/featured-listings";
import { PublicListingGrid } from "@/components/public-listing-grid";
import { ExploreLevels, type ExploreTab } from "@/components/home-mobile/explore-levels";
import { FeaturedCarousel } from "@/components/home-mobile/featured-carousel";
import { WeekCar } from "@/components/home-mobile/week-car";
import { BUDGET_RANGES, ERA_RANGES, STYLE_OPTIONS, countExplore, matchesExplore } from "@/lib/explore";
import { getPublishedListings, type PublicListingSummary } from "@/lib/public-marketplace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const listings = await getPublishedListings();
  const featured = listings.filter((listing) => listing.isFeatured)
    .sort((a, b) => (a.featuredOrder ?? Number.MAX_SAFE_INTEGER) - (b.featuredOrder ?? Number.MAX_SAFE_INTEGER));
  const highlights = (featured.length ? featured : listings).slice(0, 5);
  const selection = (featured.length ? featured : listings).slice(0, 8);
  const newest = (a: PublicListingSummary, b: PublicListingSummary) => new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime();
  // Auto de la semana: el destacado más reciente (la selección editorial será BR-19).
  const weekCar = [...featured].sort(newest)[0] ?? listings[0];
  const mobileFeatured = (featured.length ? featured : listings).filter((listing) => listing.id !== weekCar?.id).slice(0, 6);
  return (
    <main className="public-shell min-w-0 flex-1">
      <div className="hidden lg:block">
      {highlights.length ? <FeaturedListings listings={highlights} /> : <section className="grid min-h-[22rem] place-items-center px-5 text-center"><div><p className="editorial-kicker">Selección DRVN</p><h1 className="mt-2 text-2xl font-semibold tracking-tight">Los próximos autos están por llegar.</h1></div></section>}
      <section className="px-5 lg:px-8">
        <div className="public-raised mx-auto mt-4 flex max-w-7xl flex-col gap-3 rounded-md border public-rule px-4 py-3 lg:flex-row lg:items-center">
          <h2 className="shrink-0 text-sm font-bold text-zinc-100">Explorar autos</h2>
          <form action="/autos" role="search" className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[1fr_1fr_1.5fr_auto]">
            <label className="sr-only" htmlFor="home-brand">Marca</label><input id="home-brand" name="marca" placeholder="Marca" className="public-field h-9 min-w-0 px-3 text-xs placeholder:text-zinc-400" />
            <label className="sr-only" htmlFor="home-model">Modelo</label><input id="home-model" name="modelo" placeholder="Modelo" className="public-field h-9 min-w-0 px-3 text-xs placeholder:text-zinc-400" />
            <label className="sr-only" htmlFor="home-keyword">Año o palabra clave</label><input id="home-keyword" name="q" placeholder="Año o palabra clave" className="public-field h-9 min-w-0 px-3 text-xs placeholder:text-zinc-400" />
            <button className="h-9 bg-hueso text-noche px-5 text-[11px] font-bold transition-colors hover:bg-hueso/90">Ver autos</button>
          </form>
          <nav aria-label="Orden rápido" className="flex shrink-0 items-center gap-3 text-[10px] font-semibold text-zinc-400"><Link href="/autos" className="text-zinc-200 hover:text-white">Recientes</Link><Link href="/autos?orden=price-asc" className="hover:text-white">Precio</Link><Link href="/autos?orden=mileage" className="hover:text-white">Kilometraje</Link></nav>
        </div>
      </section>
      {selection.length ? <section className="mx-auto max-w-7xl px-5 py-12 lg:px-8 lg:py-14"><div className="mb-5 flex items-end justify-between gap-4"><div><p className="editorial-kicker">Curaduría</p><h2 className="mt-1 text-xl font-bold tracking-tight">Destacados / selección</h2></div><Link href="/autos?orden=newest" className="text-[11px] font-semibold text-zinc-400 transition-colors hover:text-white">Ver todos&nbsp; →</Link></div><PublicListingGrid listings={selection} /></section> : null}
      <section className="mx-auto max-w-7xl border-t public-rule px-5 py-12 lg:px-8 lg:py-14"><div className="mb-5 flex items-end justify-between gap-4"><div><p className="editorial-kicker !text-orange-500">Recién publicados</p><h2 className="mt-1 text-xl font-bold tracking-tight">Nuevas publicaciones</h2></div><Link href="/autos" className="text-[11px] font-semibold text-zinc-400 transition-colors hover:text-white">Explorar catálogo&nbsp; →</Link></div>{listings.length ? <PublicListingGrid listings={listings.slice(0, 8)} /> : <p className="border border-dashed border-white/15 p-6 text-sm text-zinc-400">Aún no hay publicaciones disponibles.</p>}</section>
      </div>
      <div className="lg:hidden">
        <h1 className="sr-only">Autos interesantes, publicados por sus propietarios</h1>
        {weekCar ? <WeekCar listing={weekCar} /> : <section data-nivel="semana" className="grid min-h-[22rem] place-items-center px-5 text-center"><h1 className="titulo text-titulo-xs">Los próximos autos están por llegar.</h1></section>}
        {mobileFeatured.length ? <FeaturedCarousel listings={mobileFeatured} /> : null}
        <ExploreLevels tabs={exploreTabs(listings)} />
      </div>
    </main>
  );
}

/** Conteos reales sobre los anuncios publicados, con la forma de BR-17. */
function exploreTabs(listings: PublicListingSummary[]): ExploreTab[] {
  const counts = countExplore(listings);
  const photo = (filter: Parameters<typeof matchesExplore>[1]) => listings.find((listing) => listing.photos[0]?.url && matchesExplore(listing, filter))?.photos[0]?.url ?? null;
  const rows = (facet: "style" | "budget" | "era", param: string, options: readonly { key: string }[]) =>
    counts[facet].filter((row) => row.count > 0 && options.some((option) => option.key === row.key))
      .map((row) => ({ ...row, href: `/autos?${new URLSearchParams({ [param]: row.key })}`, photo: photo({ [facet]: row.key }) }));
  return [
    { key: "estilo", label: "Estilo", rows: rows("style", "estilo", STYLE_OPTIONS) },
    { key: "presupuesto", label: "Presupuesto", rows: rows("budget", "presupuesto", BUDGET_RANGES) },
    { key: "epoca", label: "Época", rows: rows("era", "epoca", ERA_RANGES) },
  ];
}
