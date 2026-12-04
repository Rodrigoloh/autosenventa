import "server-only";

import { unstable_cache } from "next/cache";
import { z } from "zod";
import { BODY_STYLES } from "@/lib/listing-validation";
import {
  BUDGET_RANGES, ERA_RANGES, type ExploreCounts, type MarketplaceFilterInput, type MarketplaceFilters,
} from "@/lib/marketplace-filters";
import { marketplaceLocationSchema } from "@/lib/marketplace-location";
import { getPublishedListings } from "@/lib/public-marketplace";
import { createAdminClient } from "@/lib/supabase/admin";

function databaseFilters(input: MarketplaceFilterInput) {
  const clean = (value: unknown) => typeof value === "string" ? value.trim().slice(0, 80).toLocaleLowerCase("es-MX") : "";
  const location = input?.location === undefined ? undefined : marketplaceLocationSchema.parse(input.location);
  return {
    ...(location ? { location } : {}),
    q: clean(input?.q),
    brand: clean(input?.brand),
    model: clean(input?.model),
    style: clean(input?.style),
    budget: BUDGET_RANGES.find((range) => range.key === input?.budget),
    era: ERA_RANGES.find((range) => range.key === input?.era),
  };
}

const pageSchema = z.object({
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  ids: z.array(z.uuid()),
  brands: z.array(z.string()),
  models: z.array(z.string()),
  distanceKm: z.record(z.uuid(), z.number().int().nonnegative()).default({}),
});

export async function getMarketplacePage(filters: MarketplaceFilters, pageSize = 12) {
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) throw new RangeError("pageSize debe estar entre 1 y 50");
  const { data, error } = await createAdminClient().rpc("get_marketplace_catalog", {
    filters: databaseFilters(filters),
    sort_order: filters.order,
    requested_page: filters.page,
    page_size: pageSize,
  });
  if (error) throw new Error("No pudimos consultar el catálogo público.");
  const { ids, distanceKm, ...page } = pageSchema.parse(data);
  const listings = new Map((await getPublishedListings(ids)).map((listing) => [listing.id, listing]));
  const items = ids.flatMap((id) => {
    const listing = listings.get(id);
    return listing ? [{ ...listing, distanceKm: distanceKm[id] ?? null }] : [];
  });
  return { ...page, items, pageCount: Math.max(1, Math.ceil(page.total / pageSize)) };
}

export async function readMarketplaceTotal(filters: MarketplaceFilterInput): Promise<number> {
  const { data, error } = await createAdminClient().rpc("get_marketplace_total", {
    filters: databaseFilters(filters),
  });
  if (error) throw new Error("No pudimos contar los anuncios.");
  return z.number().int().nonnegative().parse(data);
}

const facet = z.array(z.object({ key: z.string(), label: z.string(), count: z.number().int().nonnegative() }));
const facets = z.object({ style: facet, budget: facet, era: facet, brand: facet });

async function readFacets(filters: ReturnType<typeof databaseFilters>) {
  const { data, error } = await createAdminClient().rpc("get_marketplace_facets", {
    filters,
    budgets: BUDGET_RANGES,
    eras: ERA_RANGES,
    styles: BODY_STYLES,
  });
  if (error) throw new Error("No pudimos consultar los conteos de Explorar.");
  return facets.parse(data);
}

function cachedFacets(filters: ReturnType<typeof databaseFilters>, revision: string) {
  return unstable_cache(() => readFacets(filters), ["marketplace-facets-v1", revision, JSON.stringify(filters)], {
    revalidate: 30,
  })();
}

export async function readExploreCounts(filters: MarketplaceFilterInput): Promise<ExploreCounts> {
  const normalized = databaseFilters(filters);
  if (normalized.location && "lat" in normalized.location) return readFacets(normalized);
  const { data, error } = await createAdminClient().rpc("get_marketplace_facet_revision");
  if (error || typeof data !== "string") return readFacets(normalized);
  return cachedFacets(normalized, data);
}
