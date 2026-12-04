import { countExplore, matchesExplore, type ExploreItem } from "@/lib/explore";

import type { ExploreCounts, MarketplaceFilterInput } from "@/lib/marketplace-filters";
export type { ExploreCounts, FacetCount } from "@/lib/marketplace-filters";

export type ExploreCountsAdapter = {
  getExploreCounts(filters: MarketplaceFilterInput): Promise<ExploreCounts>;
  /** Total de «Ver N autos». */
  getMarketplaceTotal(filters: MarketplaceFilterInput): Promise<number>;
};

/** Adaptador simulado sobre una lista en memoria (datos ficticios para /dev/ui). */
export function createMockExploreCounts(items: ExploreItem[]): ExploreCountsAdapter {
  const facets = ({ style, budget, era, brand, transmission }: MarketplaceFilterInput) => ({ style, budget, era, brand, transmission });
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
