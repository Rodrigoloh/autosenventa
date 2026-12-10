"use server";

import { getMarketplaceCursorPage, readMarketplaceTotal } from "@/lib/marketplace-queries";
import { RECENT_PAGE_SIZE, recentMarketplaceInput, type RecentCursor, type RecentFilters, type RecentPage } from "@/lib/recent-feed";

/**
 * Recién publicados sobre `get_marketplace_catalog` en modo cursor (BR-34): published_at DESC NULLS LAST, id DESC.
 * Primera página con cursor null; después se reenvía `nextCursor` tal cual.
 */
export async function getRecentPage(filters: RecentFilters, cursor: RecentCursor | null): Promise<RecentPage> {
  return getMarketplaceCursorPage(recentMarketplaceInput(filters), cursor, RECENT_PAGE_SIZE);
}

/** Total real para «Ver N autos» de la hoja móvil. */
export async function getRecentTotal(filters: RecentFilters): Promise<number> {
  return readMarketplaceTotal(recentMarketplaceInput(filters));
}
