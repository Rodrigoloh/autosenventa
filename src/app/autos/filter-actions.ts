"use server";

import type { ExploreCounts, MarketplaceFilterInput, Suggestion } from "@/lib/marketplace-filters";
import { readExploreCounts, readMarketplaceTotal, readSuggestions } from "@/lib/marketplace-queries";

export async function getExploreCounts(filters: MarketplaceFilterInput): Promise<ExploreCounts> {
  return readExploreCounts(filters);
}

export async function getMarketplaceTotal(filters: MarketplaceFilterInput): Promise<number> {
  return readMarketplaceTotal(filters);
}

export async function getSuggestions(query: string): Promise<Suggestion[]> {
  return readSuggestions(query);
}
