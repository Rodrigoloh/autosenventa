"use server";

import { getMarketplacePage } from "@/lib/marketplace-queries";
import { RECENT_PAGE_SIZE, recentMarketplaceFilters, type RecentFilters, type RecentPage } from "@/lib/recent-feed";

/**
 * Página de Recién publicados sobre `get_marketplace_catalog` (BR-17 + BR-23), del más reciente al más antiguo.
 * TODO(Codex): paginación por cursor (published_at, id). Con páginas por número, un anuncio publicado a media
 * lectura recorre la lista: el cliente quita repetidos, pero puede saltarse uno.
 */
export async function getRecentPage(filters: RecentFilters, page: number): Promise<RecentPage> {
  const safePage = Number.isSafeInteger(page) && page > 0 && page < 10_000 ? page : 1;
  const result = await getMarketplacePage(recentMarketplaceFilters(filters, safePage), RECENT_PAGE_SIZE);
  return { items: result.items, total: result.total, hasMore: safePage < result.pageCount };
}
