import type { Metadata } from "next";
import Link from "next/link";
import { PublicListingGrid } from "@/components/public-listing-grid";
import { marketplaceHref, parseMarketplaceFilters } from "@/lib/marketplace-filters";
import { getMarketplacePage } from "@/lib/marketplace-queries";
import { DesktopFilters, ResultsBar } from "@/components/catalog/desktop-filters";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Explorar autos", description: "Autos publicados y disponibles en DRVN." };
const PAGE_SIZE = 12;

export default async function AutosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseMarketplaceFilters(await searchParams);
  const { brands, models, total, pageCount, page, items: visible } = await getMarketplacePage(filters, PAGE_SIZE);

  return <main className="public-shell min-w-0 flex-1 lg:bg-noche">
    <section className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-12">
      {/* Móvil: sin cambios. Escritorio: filtros a la izquierda y barra de resultados arriba. */}
      <div className="lg:hidden">
      <p className="editorial-kicker !text-orange-500">Marketplace</p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4 border-b public-rule pb-8"><h1 className="text-3xl font-bold tracking-[-0.04em] sm:text-4xl">Explorar autos</h1><p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">{total} {total === 1 ? "auto publicado" : "autos publicados"}</p></div>
      <form id="buscar" action="/autos" role="search" className="public-surface mt-8 grid scroll-mt-24 gap-4 border-y public-rule p-5 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">Texto libre<input name="q" defaultValue={filters.q} placeholder="Año, ciudad, versión…" className="public-field mt-2 h-11 w-full px-3 font-normal normal-case tracking-normal placeholder:text-zinc-400" /></label>
        <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">Marca<select name="marca" defaultValue={filters.brand} className="public-field mt-2 h-11 w-full px-3 font-normal normal-case tracking-normal"><option value="">Todas</option>{brands.map((brand) => <option key={brand}>{brand}</option>)}</select></label>
        <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">Modelo<select name="modelo" defaultValue={filters.model} className="public-field mt-2 h-11 w-full px-3 font-normal normal-case tracking-normal"><option value="">Todos</option>{models.map((model) => <option key={model}>{model}</option>)}</select></label>
        <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">Orden<select name="orden" defaultValue={filters.order} className="public-field mt-2 h-11 w-full px-3 font-normal normal-case tracking-normal"><option value="newest">Más recientes</option><option value="price-asc">Menor precio</option><option value="price-desc">Mayor precio</option><option value="mileage">Menor kilometraje</option></select></label>
        {filters.style ? <input type="hidden" name="estilo" value={filters.style} /> : null}
        {filters.budget ? <input type="hidden" name="presupuesto" value={filters.budget} /> : null}
        {filters.era ? <input type="hidden" name="epoca" value={filters.era} /> : null}
        <button className="h-11 bg-hueso text-noche px-5 text-sm font-bold hover:bg-hueso/90">Aplicar filtros</button>
        {(filters.q || filters.brand || filters.model || filters.style || filters.budget || filters.era || filters.order !== "newest") ? <Link href="/autos" className="text-xs font-semibold text-zinc-400 underline underline-offset-4 hover:text-white">Limpiar filtros</Link> : null}
      </form>
      </div>
      <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10">
        <DesktopFilters filters={filters} brands={brands} models={models} />
        <div className="min-w-0">
          <ResultsBar filters={filters} total={total} />
          <div className="mt-12 lg:mt-6">{visible.length ? <PublicListingGrid listings={visible} /> : <div className="rounded-[1rem] border border-hueso/10 px-6 py-14 text-center"><h2 className="titulo text-titulo-xs text-hueso">Nada con esos filtros… todavía.</h2><p className="mt-3 text-arena">Quita un filtro para ver más autos.</p><Link href="/autos" className="mt-6 inline-flex min-h-11 items-center rounded-full border border-hueso/20 px-5 text-nota text-hueso hover:border-hueso">Limpiar filtros</Link></div>}</div>
      {pageCount > 1 ? <nav aria-label="Paginación" className="mt-12 flex items-center justify-center gap-3"><Link aria-disabled={page === 1} tabIndex={page === 1 ? -1 : undefined} href={marketplaceHref(filters, Math.max(1, page - 1))} className={`border border-white/15 px-4 py-2 text-sm font-semibold ${page === 1 ? "pointer-events-none text-zinc-400" : "hover:border-orange-500"}`}>Anterior</Link><span className="text-sm text-zinc-400">Página {page} de {pageCount}</span><Link aria-disabled={page === pageCount} tabIndex={page === pageCount ? -1 : undefined} href={marketplaceHref(filters, Math.min(pageCount, page + 1))} className={`border border-white/15 px-4 py-2 text-sm font-semibold ${page === pageCount ? "pointer-events-none text-zinc-400" : "hover:border-orange-500"}`}>Siguiente</Link></nav> : null}
        </div>
      </div>
    </section>
  </main>;
}
