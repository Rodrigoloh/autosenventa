import { redirect } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicListingGrid } from "@/components/public-listing-grid";
import { focusRing } from "@/components/ui/styles";
import { isFolioQuery, marketplaceHref, parseMarketplaceFilters } from "@/lib/marketplace-filters";
import { getMarketplacePage } from "@/lib/marketplace-queries";
import { DesktopFilters, ResultsBar } from "@/components/catalog/desktop-filters";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Explorar autos", description: "Autos publicados y disponibles en DRVN." };
const PAGE_SIZE = 12;
const pager = cn("inline-flex min-h-11 items-center px-3 text-nota text-hueso underline-offset-6 hover:underline", focusRing);

export default async function AutosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseMarketplaceFilters(await searchParams);
  const { total, pageCount, page, items: visible } = await getMarketplacePage(filters, PAGE_SIZE);
  // Folio (BR-35): «DRVN-1042» o «1042» solo, con un único resultado, lleva directo al anuncio.
  if (isFolioQuery(filters.q) && total === 1 && visible.length === 1 && filters.page === 1) redirect(`/autos/${visible[0].id}`);

  return <main data-fondo="noche" className="min-w-0 flex-1 bg-noche text-hueso scheme-dark">
    <section className="mx-auto max-w-7xl px-5 pt-4 pb-14 lg:px-8 lg:py-12">
      {/* Móvil: el buscador vive en el header; los filtros abren la hoja. */}
      <div className="lg:hidden">
        <h1 className="titulo text-[2.125rem] tracking-[-0.045em]">Explorar autos</h1>
      </div>
      <h1 className="sr-only max-lg:hidden">Explorar autos</h1>
      <div className="mt-5 lg:mt-0 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10">
        <DesktopFilters filters={filters} total={total} />
        <div className="min-w-0">
          <ResultsBar filters={filters} total={total} />
          <div className="mt-6">{visible.length ? <PublicListingGrid listings={visible} /> : <div className="rounded-[1rem] border border-hueso/10 px-6 py-14 text-center"><h2 className="titulo text-titulo-xs text-hueso">Nada con esos filtros… todavía.</h2><p className="mt-3 text-arena">Quita un filtro o amplía el radio para ver más autos.</p><Link href="/autos" className={cn("mt-6 inline-flex min-h-11 items-center text-nota text-hueso underline underline-offset-6", focusRing)}>Limpiar filtros</Link></div>}</div>
          {pageCount > 1 ? (
            <nav aria-label="Paginación" className="mt-12 flex items-center justify-center gap-4">
              <Link aria-disabled={page === 1} tabIndex={page === 1 ? -1 : undefined} href={marketplaceHref(filters, Math.max(1, page - 1))} className={cn(pager, page === 1 && "pointer-events-none text-tabaco")}>Anterior</Link>
              <span className="etiqueta text-meta text-tabaco">Página {page} de {pageCount}</span>
              <Link aria-disabled={page === pageCount} tabIndex={page === pageCount ? -1 : undefined} href={marketplaceHref(filters, Math.min(pageCount, page + 1))} className={cn(pager, page === pageCount && "pointer-events-none text-tabaco")}>Siguiente</Link>
            </nav>
          ) : null}
        </div>
      </div>
    </section>
  </main>;
}
