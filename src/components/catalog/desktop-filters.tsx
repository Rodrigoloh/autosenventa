import Link from "next/link";
import { ChevronDown, X } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import { wholeStateLabel } from "@/lib/marketplace-location";
import { boundLabel, BUDGET_RANGES, ERA_RANGES, joinStyles, marketplaceHref, styleList, rangeLabel, TRANSMISSION_FACETS, type MarketplaceFilters, type MarketplaceOrder } from "@/lib/marketplace-filters";
import { FilterColumn, FilterSheet } from "./filter-sheet";
import { MunicipalityName } from "./municipality-name";
import { cn } from "@/lib/utils";

const ORDERS: Array<{ key: MarketplaceOrder; label: string }> = [
  { key: "newest", label: "Recientes" },
  { key: "most_complete", label: "Más completos" },
  { key: "price-asc", label: "Precio: menor a mayor" },
  { key: "price-desc", label: "Precio: mayor a menor" },
  { key: "mileage", label: "Kilometraje" },
];

/** Columna de filtros de escritorio: mismos controles que la hoja móvil. Marca y modelo llegan por el buscador. */
export function DesktopFilters({ filters, total }: { filters: MarketplaceFilters; total: number }) {
  return (
    <div className="hidden self-start lg:sticky lg:top-24 lg:block">
      <FilterColumn key={marketplaceHref(filters, 1)} filters={filters} total={total} />
    </div>
  );
}

type Chip = { label: React.ReactNode; text?: string; href: string };

/** Barra de resultados: «N autos», chips de filtros activos (se quitan con un toque) y «Ordenar por». */
export function ResultsBar({ filters, total }: { filters: MarketplaceFilters; total: number }) {
  const mxn = (value: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(value);
  const location = filters.location && "municipalityId" in filters.location ? filters.location : null;
  const without = (patch: Partial<MarketplaceFilters>) => marketplaceHref({ ...filters, ...patch }, 1);
  const chips = ([
    filters.q && { label: `«${filters.q}»`, href: without({ q: "" }) },
    filters.brand && { label: filters.brand, href: without({ brand: "", model: "" }) },
    filters.model && { label: filters.model, href: without({ model: "" }) },
    filters.budget && { label: rangeLabel(BUDGET_RANGES, filters.budget, mxn), href: without({ budget: "" }) },
    filters.era && { label: rangeLabel(ERA_RANGES, filters.era, String), href: without({ era: "" }) },
    (filters.priceMin !== null || filters.priceMax !== null) && { label: boundLabel(filters.priceMin, filters.priceMax, mxn), href: without({ priceMin: null, priceMax: null }) },
    (filters.yearMin !== null || filters.yearMax !== null) && { label: boundLabel(filters.yearMin, filters.yearMax, String), href: without({ yearMin: null, yearMax: null }) },
    filters.transmission && { label: TRANSMISSION_FACETS.find((option) => option.key === filters.transmission)?.label ?? "", href: without({ transmission: "" }) },
    location && { label: <>A {location.radiusKm} km de <MunicipalityName id={location.municipalityId} /></>, text: `ubicación a ${location.radiusKm} km`, href: without({ location: undefined }) },
    filters.location && "stateId" in filters.location && { label: wholeStateLabel(filters.location.stateId), href: without({ location: undefined }) },
    ...styleList(filters.style).map((style, _, all) => ({ label: style, href: without({ style: joinStyles(all.filter((other) => other !== style)) }) })),
  ] as Array<Chip | false | "" | null | undefined>).filter((chip): chip is Chip => Boolean(chip));
  const current = ORDERS.find((order) => order.key === filters.order) ?? ORDERS[0];

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-linea pb-4">
      <p className="titulo text-titulo-xs">{total} {total === 1 ? "auto" : "autos"}</p>
      <div className="ml-auto lg:hidden"><FilterSheet filters={filters} total={total} /></div>
      {chips.length ? (
        <ul aria-label="Filtros activos" className="flex gap-2 max-lg:order-last max-lg:-mx-5 max-lg:w-[calc(100%+2.5rem)] max-lg:overflow-x-auto max-lg:px-5 max-lg:[scrollbar-width:none] lg:flex-wrap">
          {chips.map((chip) => (
            <li key={chip.href}>
              <Link href={chip.href} aria-label={`Quitar filtro ${chip.text ?? chip.label}`}
                className={cn("inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-hueso/16 pr-2.5 pl-3.5 text-nota text-hueso hover:border-hueso/40", focusRing)}>
                {chip.label}<X className="size-3.5 text-tabaco" aria-hidden="true" />
              </Link>
            </li>
          ))}
          {chips.length > 1 ? <li className="shrink-0"><Link href="/autos" className={cn("inline-flex h-8 items-center px-2 text-nota text-arena underline-offset-4 hover:underline", focusRing)}>Quitar todos</Link></li> : null}
        </ul>
      ) : null}
      <details className="group relative lg:ml-auto">
        <summary className={cn("flex h-9 cursor-pointer list-none items-center gap-2 rounded-full border border-hueso/14 px-4 text-nota text-arena hover:text-hueso [&::-webkit-details-marker]:hidden", focusRing)}>
          Ordenar por: <span className="text-hueso">{current.label}</span>
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <ul className="absolute right-0 z-20 mt-2 w-60 overflow-hidden rounded-[0.875rem] border border-hueso/10 bg-tarjeta py-1.5 shadow-[0_18px_40px_rgb(0_0_0/0.5)]">
          {ORDERS.map((order) => (
            <li key={order.key}>
              <Link href={marketplaceHref({ ...filters, order: order.key }, 1)} aria-current={order.key === filters.order ? "true" : undefined}
                className={cn("block px-4 py-2.5 text-nota", order.key === filters.order ? "bg-hueso/8 text-hueso" : "text-arena hover:text-hueso", focusRing)}>
                {order.label}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
