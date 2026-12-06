import { marketplaceLocationSchema, type MarketplaceLocation } from "./marketplace-location";

export const BUDGET_RANGES = [
  { key: "under-250k", label: "Menos de $250 mil", min: null, max: 250_000 },
  { key: "250k-500k", label: "$250–500 mil", min: 250_000, max: 500_000 },
  { key: "500k-1m", label: "$500 mil–1 millón", min: 500_000, max: 1_000_000 },
  { key: "1m-2m", label: "$1–2 millones", min: 1_000_000, max: 2_000_000 },
  { key: "2m-plus", label: "$2 millones o más", min: 2_000_000, max: null },
] as const;

export const ERA_RANGES = [
  { key: "through-1979", label: "Hasta 1979", min: null, max: 1980 },
  { key: "1980s", label: "1980–89", min: 1980, max: 1990 },
  { key: "1990s", label: "1990–99", min: 1990, max: 2000 },
  { key: "2000s", label: "2000–09", min: 2000, max: 2010 },
  { key: "2010-plus", label: "2010 en adelante", min: 2010, max: null },
] as const;

export const TRANSMISSION_FACETS = [
  { key: "manual", label: "Manual" },
  { key: "automatica", label: "Automática" },
  { key: "otra", label: "Otra" },
] as const;
export type TransmissionKey = typeof TRANSMISSION_FACETS[number]["key"];

export type MarketplaceFilterInput = {
  location?: MarketplaceLocation;
  transmission?: TransmissionKey | "";
  q?: string;
  brand?: string;
  model?: string;
  style?: string;
  /** Un tramo de BR-17 («250k-500k») o tramos contiguos («250k-500k..1m-2m»). Ver `parseRangeValue`. */
  budget?: string;
  era?: string;
};
export type MarketplaceOrder = "most_complete" | "newest" | "price-asc" | "price-desc" | "mileage";
export type MarketplaceFilters = Required<Omit<MarketplaceFilterInput, "location" | "transmission">>
  & Pick<MarketplaceFilterInput, "location" | "transmission"> & { order: MarketplaceOrder; page: number };

export type FacetCount = { key: string; label: string; count: number };
export type ExploreCounts = { transmission: FacetCount[]; style: FacetCount[]; budget: FacetCount[]; era: FacetCount[]; brand: FacetCount[] };

export function parseMarketplaceFilters(params: Record<string, string | string[] | undefined>): MarketplaceFilters {
  const one = (value: unknown) => typeof value === "string" ? value.trim().slice(0, 80) : "";
  const order = one(params.orden);
  const page = Number(one(params.pagina));
  const location = marketplaceLocationSchema.safeParse({ municipalityId: one(params.municipio), radiusKm: Number(one(params.radio)) });
  return {
    ...(location.success ? { location: location.data } : {}),
    q: one(params.q),
    brand: one(params.marca),
    model: one(params.modelo),
    style: one(params.estilo),
    transmission: TRANSMISSION_FACETS.find((option) => option.key === one(params.transmision))?.key ?? "",
    budget: parseRangeValue(BUDGET_RANGES, one(params.presupuesto)),
    era: parseRangeValue(ERA_RANGES, one(params.epoca)),
    order: order === "most_complete" || order === "price-asc" || order === "price-desc" || order === "mileage" ? order : "newest",
    page: Number.isSafeInteger(page) && page > 0 ? Math.min(page, 2_147_483_647) : 1,
  };
}

export function marketplaceHref(filters: MarketplaceFilters, page: number) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.brand) params.set("marca", filters.brand);
  if (filters.model) params.set("modelo", filters.model);
  if (filters.style) params.set("estilo", filters.style);
  if (filters.transmission) params.set("transmision", filters.transmission);
  if (filters.budget) params.set("presupuesto", filters.budget);
  if (filters.era) params.set("epoca", filters.era);
  if (filters.location && "municipalityId" in filters.location) {
    params.set("municipio", filters.location.municipalityId);
    params.set("radio", String(filters.location.radiusKm));
  }
  if (filters.order !== "newest") params.set("orden", filters.order);
  if (page > 1) params.set("pagina", String(page));
  const query = params.toString();
  return query ? `/autos?${query}` : "/autos";
}

export type Suggestion =
  | { kind: "brand"; id: string; label: string }
  | { kind: "model"; id: string; label: string; brand: { id: string; label: string } };

/* Rangos de precio y época: los tramos de BR-17 son las marcas del slider doble. Un valor es un tramo
   («1990s») o un intervalo de tramos contiguos («1980s..2000s»). Sin valor = todos. */
type Range = { key: string; label: string; min: number | null; max: number | null };

/** Índices [desde, hasta] del valor, o null si no es válido o está vacío. */
export function rangeSpan(ranges: readonly Range[], value: string | undefined): [number, number] | null {
  if (!value) return null;
  const parts = value.split("..");
  if (parts.length > 2) return null;
  const [first, last = first] = parts;
  const from = ranges.findIndex((range) => range.key === first);
  const to = ranges.findIndex((range) => range.key === last);
  return from >= 0 && to >= from ? [from, to] : null;
}

/** Normaliza: inválido o todos los tramos → ""; un solo tramo → su key; varios → «desde..hasta». */
export function rangeValue(ranges: readonly Range[], from: number, to: number) {
  if (from < 0 || to >= ranges.length || from > to || (from === 0 && to === ranges.length - 1)) return "";
  return from === to ? ranges[from].key : `${ranges[from].key}..${ranges[to].key}`;
}

export function parseRangeValue(ranges: readonly Range[], raw: string) {
  const span = rangeSpan(ranges, raw);
  return span ? rangeValue(ranges, span[0], span[1]) : "";
}

/** Límites para la consulta (mismo formato que un tramo: min incluido, max excluido). */
export function rangeBounds(ranges: readonly Range[], value: string | undefined) {
  const span = rangeSpan(ranges, value);
  if (!span || (span[0] === 0 && span[1] === ranges.length - 1)) return undefined;
  return { min: ranges[span[0]].min, max: ranges[span[1]].max };
}

/** Etiqueta legible: la del tramo, o «desde – hasta» con los extremos de cada tramo. */
export function rangeLabel(ranges: readonly Range[], value: string | undefined, format: (value: number) => string) {
  const span = rangeSpan(ranges, value);
  if (!span) return "";
  if (span[0] === span[1]) return ranges[span[0]].label;
  const { min } = ranges[span[0]];
  const { max } = ranges[span[1]];
  if (min === null) return `Menos de ${format(max!)}`;
  if (max === null) return `${format(min)} o más`;
  return `${format(min)} – ${format(max)}`;
}
