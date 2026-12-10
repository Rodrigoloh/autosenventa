import { boundLabel, boundPair, joinStyles, marketplaceHref, parseMarketplaceFilters, PRICE_DOMAIN, styleList, stylesLabel, YEAR_DOMAIN, type MarketplaceFilterInput } from "@/lib/marketplace-filters";
import { wholeStateLabel, type PlaceChoice } from "@/lib/marketplace-location";
import type { PublicListingSummary } from "@/lib/public-marketplace";

export const RECENT_PAGE_SIZE = 12;

/**
 * Filtros de Recién publicados (BR-34): Año y Precio con rangos libres (null = sin límite, ambos extremos incluidos),
 * Tipo con selección múltiple y Ciudad (BR-23).
 */
export type RecentFilters = {
  yearMin: number | null;
  yearMax: number | null;
  priceMin: number | null;
  priceMax: number | null;
  styles: string[];
  location: PlaceChoice | null;
};
export type RecentFilterKey = "year" | "price" | "style" | "location";
export const EMPTY_RECENT_FILTERS: RecentFilters = { yearMin: null, yearMax: null, priceMin: null, priceMax: null, styles: [], location: null };

/** Cursor de BR-34: se reenvía tal cual (el timestamp es texto con microsegundos, nunca Date). */
export type RecentCursor = { after_published_at: string | null; after_id: string };
export type RecentPage = { items: PublicListingSummary[]; total: number; nextCursor: RecentCursor | null };

/** Filtros normalizados con el mismo parser que la URL de /autos (dominio, invertidos, estilos repetidos). */
function parsed(filters: RecentFilters) {
  return parseMarketplaceFilters({
    estilo: joinStyles(filters.styles),
    anio_min: filters.yearMin?.toString(), anio_max: filters.yearMax?.toString(),
    precio_min: filters.priceMin?.toString(), precio_max: filters.priceMax?.toString(),
    ...(filters.location && "stateId" in filters.location ? { estado: filters.location.stateId }
      : filters.location ? { municipio: filters.location.municipalityId, radio: String(filters.location.radiusKm) } : {}),
  });
}

/** Lo que va a `get_marketplace_catalog` / `get_marketplace_total`. */
export function recentMarketplaceInput(filters: RecentFilters): MarketplaceFilterInput {
  const { style, yearMin, yearMax, priceMin, priceMax, location } = parsed(filters);
  return { style, yearMin, yearMax, priceMin, priceMax, ...(location ? { location } : {}) };
}

/** «Ver todo en Explorar»: /autos con los mismos rangos libres, tipos y ciudad. */
export const recentExploreHref = (filters: RecentFilters) => marketplaceHref(parsed(filters), 1);

export const mxnFull = (value: number) => `$${new Intl.NumberFormat("en-US").format(value)}`;

/** Texto de la píldora activa: «1990–2010», «Hasta $500,000», «Coupé +2», «Monterrey · 50 km». */
export function recentPillValue(filters: RecentFilters, key: RecentFilterKey) {
  if (key === "year") return boundLabel(filters.yearMin, filters.yearMax, String);
  if (key === "price") return boundLabel(filters.priceMin, filters.priceMax, mxnFull);
  if (key === "style") return stylesLabel(joinStyles(filters.styles));
  if (!filters.location) return "";
  if ("stateId" in filters.location) return wholeStateLabel(filters.location.stateId);
  return `${filters.location.name?.split(",")[0] ?? "Municipio"} · ${filters.location.radiusKm} km`;
}

/** Quita un filtro del borrador. */
export function clearRecentFilter(filters: RecentFilters, key: RecentFilterKey): RecentFilters {
  if (key === "year") return { ...filters, yearMin: null, yearMax: null };
  if (key === "price") return { ...filters, priceMin: null, priceMax: null };
  if (key === "style") return { ...filters, styles: [] };
  return { ...filters, location: null };
}

/** Normaliza límites y tipos como lo hace el servidor. */
export function normalizeRecentFilters(filters: RecentFilters): RecentFilters {
  const [yearMin, yearMax] = boundPair(filters.yearMin, filters.yearMax, YEAR_DOMAIN);
  const [priceMin, priceMax] = boundPair(filters.priceMin, filters.priceMax, PRICE_DOMAIN);
  return { ...filters, yearMin, yearMax, priceMin, priceMax, styles: styleList(joinStyles(filters.styles)) };
}

/**
 * Escalas de los sliders libres. Año: de 1 en 1. Precio: $10 mil hasta $500 mil, $50 mil hasta $2 M y $250 mil
 * después, hasta $10 M. El primer y el último paso de cada escala significan «sin límite» (null).
 */
export const YEAR_SCALE = { first: 1950, last: new Date().getFullYear() + 1 } as const;
export const PRICE_STEPS: readonly number[] = [
  ...Array.from({ length: 51 }, (_, i) => i * 10_000),
  ...Array.from({ length: 30 }, (_, i) => 550_000 + i * 50_000),
  ...Array.from({ length: 32 }, (_, i) => 2_250_000 + i * 250_000),
];

/** Posición más cercana en la escala de precios (para valores que vengan de otra parte). */
export function priceStepIndex(value: number | null, edge: "min" | "max") {
  if (value === null) return edge === "min" ? 0 : PRICE_STEPS.length - 1;
  let best = 0;
  PRICE_STEPS.forEach((step, index) => { if (Math.abs(step - value) < Math.abs(PRICE_STEPS[best] - value)) best = index; });
  return best;
}

/** Agrega una página sin repetir (defensa: con cursor no deberían repetirse). */
export function appendUnique(current: PublicListingSummary[], next: PublicListingSummary[]) {
  const seen = new Set(current.map((listing) => listing.id));
  return [...current, ...next.filter((listing) => !seen.has(listing.id))];
}
