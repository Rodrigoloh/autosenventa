import { countExplore, matchesExplore, type ExploreItem } from "@/lib/explore";

/**
 * Contrato de BR-17, igual al de Codex (backend/br-17 @ 28c6d75, sin merge):
 * getExploreCounts(filters) y getMarketplaceTotal(filters) en @/app/autos/filter-actions,
 * con tipos en @/lib/marketplace-filters. Aquí se replica la forma; en A2 se importa directo.
 */
export type FacetCount = { key: string; label: string; count: number };
export type ExploreCounts = { style: FacetCount[]; budget: FacetCount[]; era: FacetCount[]; brand: FacetCount[] };
export type MarketplaceFilterInput = {
  q?: string;
  brand?: string;
  model?: string;
  style?: string;
  budget?: string;
  era?: string;
};
export type ExploreCountsAdapter = {
  getExploreCounts(filters: MarketplaceFilterInput): Promise<ExploreCounts>;
  /** Total de «Ver N autos». */
  getMarketplaceTotal(filters: MarketplaceFilterInput): Promise<number>;
};

/** Adaptador simulado sobre una lista en memoria (datos ficticios para /dev/ui). */
export function createMockExploreCounts(items: ExploreItem[]): ExploreCountsAdapter {
  const facets = ({ style, budget, era, brand }: MarketplaceFilterInput) => ({ style, budget, era, brand });
  return {
    async getExploreCounts(filters) { return countExplore(items, facets(filters)); },
    async getMarketplaceTotal(filters) { return items.filter((item) => matchesExplore(item, facets(filters))).length; },
  };
}

const brands = ["Mazda", "Porsche", "BMW", "Volkswagen", "Nissan", "Mercedes-Benz"];
const styles = ["Coupé", "Convertible", "Sedán", "Hatchback", "SUV", "Pickup", null];
/** 64 autos ficticios, con precio, año y estilo faltantes a propósito. */
export const mockExploreCounts = createMockExploreCounts(Array.from({ length: 64 }, (_, i) => ({
  priceMxn: i % 9 === 0 ? null : 120_000 + ((i * 97_000) % 2_600_000),
  year: i % 11 === 0 ? null : 1962 + ((i * 7) % 62),
  bodyStyle: styles[i % styles.length],
  brandName: brands[i % brands.length],
})));
