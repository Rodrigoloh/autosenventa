import type { ExploreCounts } from "@/lib/explore-counts";
import { BODY_STYLES } from "@/lib/listing-validation";

/**
 * Rangos y facetas de Explorar (BR-17). Un solo módulo para el catálogo, los conteos y la UI.
 * Límite inferior inclusivo y superior exclusivo. Un anuncio sin el dato no suma a ningún
 * rango de esa faceta y queda fuera si esa faceta está filtrada.
 */

// Mismas claves, etiquetas y límites que @/lib/marketplace-filters (backend/br-17 @ 28c6d75).
// null = sin límite. Al integrar BR-17, este bloque se reemplaza por el import directo.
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

const inRange = (value: number, range: { min: number | null; max: number | null }) =>
  (range.min === null || value >= range.min) && (range.max === null || value < range.max);

export const STYLE_OPTIONS = BODY_STYLES.map((style) => ({ key: style, label: style }));

export type BudgetKey = (typeof BUDGET_RANGES)[number]["key"];
export type EraKey = (typeof ERA_RANGES)[number]["key"];

export type ExploreFilters = { style?: string; budget?: string; era?: string; brand?: string };
export type { ExploreCounts, FacetCount } from "@/lib/explore-counts";

/** Lo mínimo que necesita un anuncio para entrar en las facetas. */
export type ExploreItem = { priceMxn: number | string | null; year: number | null; bodyStyle?: string | null; brandName: string | null };

type Facet = keyof ExploreFilters;

export function budgetKey(price: number | string | null): BudgetKey | null {
  const value = price === null || price === "" ? NaN : Number(price);
  if (!Number.isFinite(value) || value < 0) return null;
  return BUDGET_RANGES.find((range) => inRange(value, range))?.key ?? null;
}

export function eraKey(year: number | null): EraKey | null {
  if (year === null || !Number.isInteger(year)) return null;
  return ERA_RANGES.find((range) => inRange(year, range))?.key ?? null;
}

function valueOf(item: ExploreItem, facet: Facet): string | null {
  if (facet === "budget") return budgetKey(item.priceMxn);
  if (facet === "era") return eraKey(item.year);
  if (facet === "style") return item.bodyStyle ?? null;
  return item.brandName;
}

/** Cumple todos los filtros activos, salvo el de `except` (para contar esa faceta). */
export function matchesExplore(item: ExploreItem, filters: ExploreFilters, except?: Facet) {
  return (Object.keys(filters) as Facet[]).every((facet) => {
    const wanted = filters[facet];
    if (!wanted || facet === except) return true;
    return valueOf(item, facet) === wanted;
  });
}

export function countExplore(items: ExploreItem[], filters: ExploreFilters = {}): ExploreCounts {
  const tally = (facet: Facet) => {
    const counts = new Map<string, number>();
    for (const item of items) {
      if (!matchesExplore(item, filters, facet)) continue;
      const value = valueOf(item, facet);
      if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    return counts;
  };
  const ordered = (options: readonly { key: string; label: string }[], counts: Map<string, number>) =>
    options.map(({ key, label }) => ({ key, label, count: counts.get(key) ?? 0 }));
  const brands = tally("brand");
  return {
    style: ordered(STYLE_OPTIONS, tally("style")),
    budget: ordered(BUDGET_RANGES, tally("budget")),
    era: ordered(ERA_RANGES, tally("era")),
    brand: [...brands].map(([key, count]) => ({ key, label: key, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "es-MX")),
  };
}

const facetKeys = { style: STYLE_OPTIONS, budget: BUDGET_RANGES, era: ERA_RANGES } as const;

/** Lee un valor de la URL y lo acepta solo si es una opción conocida. */
export function parseFacet(facet: keyof typeof facetKeys, raw: string) {
  return facetKeys[facet].some((option) => option.key === raw) ? raw : "";
}
