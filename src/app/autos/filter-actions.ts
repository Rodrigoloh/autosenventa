"use server";

import type { ExploreCounts, MarketplaceFilterInput } from "@/lib/marketplace-filters";
import { readExploreCounts, readMarketplaceTotal } from "@/lib/marketplace-queries";

export async function getExploreCounts(filters: MarketplaceFilterInput): Promise<ExploreCounts> {
  return readExploreCounts(filters);
}

export async function getMarketplaceTotal(filters: MarketplaceFilterInput): Promise<number> {
  return readMarketplaceTotal(filters);
}
