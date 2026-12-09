import { BUDGET_RANGES, ERA_RANGES, marketplaceHref, parseMarketplaceFilters, rangeBounds, rangeLabel, type MarketplaceFilters } from "@/lib/marketplace-filters";
import type { RadiusKm } from "@/lib/marketplace-location";
import type { PublicListingSummary } from "@/lib/public-marketplace";

export const RECENT_PAGE_SIZE = 12;

/** Filtros de Recién publicados: Año (tramos de época), Precio (tramos de presupuesto), Tipo (carrocería) y Ciudad (BR-23). */
export type RecentFilters = {
  era: string;
  budget: string;
  style: string;
  location: { municipalityId: string; radiusKm: RadiusKm; name: string | null } | null;
};
export const EMPTY_RECENT_FILTERS: RecentFilters = { era: "", budget: "", style: "", location: null };
export type RecentPage = { items: PublicListingSummary[]; total: number; hasMore: boolean };

/** Pasa por el mismo parser de /autos: valida tramos, estilo, municipio y radio igual que la URL. */
export function recentMarketplaceFilters(filters: RecentFilters, page = 1): MarketplaceFilters {
  return parseMarketplaceFilters({
    epoca: filters.era, presupuesto: filters.budget, estilo: filters.style, pagina: String(page),
    municipio: filters.location?.municipalityId, radio: filters.location ? String(filters.location.radiusKm) : undefined,
  });
}

/** «Ver todo en Explorar»: /autos con los mismos filtros. */
export const recentExploreHref = (filters: RecentFilters) => marketplaceHref(recentMarketplaceFilters(filters), 1);

const mxnFull = (value: number) => `$${new Intl.NumberFormat("en-US").format(value)}`;
const mxn = (value: number) => value >= 1_000_000 ? `$${value / 1_000_000} M` : `$${value / 1000} mil`;

/** Texto de la píldora activa: el valor elegido («1990–99», «Hasta $500 mil», «Pickup», «Monterrey · 50 km»). */
export function recentPillValue(filters: RecentFilters, key: keyof RecentFilters) {
  if (key === "era") return filters.era ? rangeLabel(ERA_RANGES, filters.era, String) : "";
  if (key === "budget") {
    const bounds = rangeBounds(BUDGET_RANGES, filters.budget);
    if (!bounds) return "";
    if (bounds.min === null) return `Hasta ${mxnFull(bounds.max!)}`;
    if (bounds.max === null) return `Desde ${mxnFull(bounds.min)}`;
    return `${mxnFull(bounds.min)}–${mxnFull(bounds.max)}`;
  }
  if (key === "style") return filters.style;
  return filters.location ? `${filters.location.name?.split(",")[0] ?? "Municipio"} · ${filters.location.radiusKm} km` : "";
}

/** Chips de filtros activos, en el orden de la fila. */
export function activeRecentFilters(filters: RecentFilters) {
  return [
    filters.era ? { key: "era" as const, label: rangeLabel(ERA_RANGES, filters.era, String) } : null,
    filters.budget ? { key: "budget" as const, label: rangeLabel(BUDGET_RANGES, filters.budget, mxn) } : null,
    filters.style ? { key: "style" as const, label: filters.style } : null,
    filters.location ? { key: "location" as const, label: `${filters.location.name ?? "Municipio"} · ${filters.location.radiusKm} km` } : null,
  ].filter((chip) => chip !== null);
}

/** Agrega una página sin repetir: con paginación por número, un anuncio nuevo recorre la lista. */
export function appendUnique(current: PublicListingSummary[], next: PublicListingSummary[]) {
  const seen = new Set(current.map((listing) => listing.id));
  return [...current, ...next.filter((listing) => !seen.has(listing.id))];
}
