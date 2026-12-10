import "server-only";

import { unstable_cache } from "next/cache";
import { z } from "zod";
import { BODY_STYLES } from "@/lib/listing-validation";
import {
  boundPair, BUDGET_RANGES, ERA_RANGES, PRICE_DOMAIN, rangeBounds, styleList, YEAR_DOMAIN, TRANSMISSION_FACETS, type ExploreCounts, type MarketplaceFilterInput, type MarketplaceFilters, type Suggestion,
} from "@/lib/marketplace-filters";
import { marketplaceLocationSchema } from "@/lib/marketplace-location";
import { getPublishedListings } from "@/lib/public-marketplace";
import { createAdminClient } from "@/lib/supabase/admin";

function databaseFilters(input: MarketplaceFilterInput) {
  const clean = (value: unknown) => typeof value === "string" ? value.trim().slice(0, 80).toLocaleLowerCase("es-MX") : "";
  const styles = styleList(typeof input?.style === "string" ? input.style.slice(0, 240) : "").map((style) => style.toLocaleLowerCase("es-MX"));
  const [yearMin, yearMax] = boundPair(input?.yearMin, input?.yearMax, YEAR_DOMAIN);
  const [priceMin, priceMax] = boundPair(input?.priceMin, input?.priceMax, PRICE_DOMAIN);
  const location = input?.location === undefined ? undefined : marketplaceLocationSchema.parse(input.location);
  return {
    ...(location ? { location } : {}),
    q: clean(input?.q),
    brand: clean(input?.brand),
    model: clean(input?.model),
    // BR-34: un estilo va como texto (igual que antes); varios, como arreglo (OR).
    style: styles.length > 1 ? styles : styles[0] ?? "",
    transmission: TRANSMISSION_FACETS.find((option) => option.key === input?.transmission)?.key,
    budget: rangeBounds(BUDGET_RANGES, input?.budget),
    era: rangeBounds(ERA_RANGES, input?.era),
    ...(yearMin !== null ? { year_min: yearMin } : {}),
    ...(yearMax !== null ? { year_max: yearMax } : {}),
    ...(priceMin !== null ? { price_min: priceMin } : {}),
    ...(priceMax !== null ? { price_max: priceMax } : {}),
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

const cursorSchema = z.object({ after_published_at: z.string().nullable(), after_id: z.uuid() });
export type MarketplaceCursor = z.infer<typeof cursorSchema>;
const cursorPageSchema = z.object({
  total: z.number().int().nonnegative(),
  ids: z.array(z.uuid()),
  distanceKm: z.record(z.uuid(), z.number().int().nonnegative()).default({}),
  nextCursor: cursorSchema.nullable(),
});

/**
 * BR-34: página por cursor (published_at DESC NULLS LAST, id DESC). El cursor se reenvía tal cual
 * (timestamp con microsegundos como texto, nunca como Date). Primera página: cursor null.
 */
export async function getMarketplaceCursorPage(filters: MarketplaceFilterInput, cursor: MarketplaceCursor | null, pageSize = 12) {
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) throw new RangeError("pageSize debe estar entre 1 y 50");
  const safeCursor = cursor === null ? null : cursorSchema.parse(cursor);
  const { data, error } = await createAdminClient().rpc("get_marketplace_catalog", {
    filters: databaseFilters(filters),
    sort_order: "newest",
    requested_page: 1,
    page_size: pageSize,
    after_published_at: safeCursor?.after_published_at ?? null,
    after_id: safeCursor?.after_id ?? null,
  });
  if (error) throw new Error("No pudimos consultar el catálogo público.");
  const { ids, distanceKm, total, nextCursor } = cursorPageSchema.parse(data);
  const listings = new Map((await getPublishedListings(ids)).map((listing) => [listing.id, listing]));
  const items = ids.flatMap((id) => {
    const listing = listings.get(id);
    return listing ? [{ ...listing, distanceKm: distanceKm[id] ?? null }] : [];
  });
  return { items, total, nextCursor };
}

export async function readMarketplaceTotal(filters: MarketplaceFilterInput): Promise<number> {
  const { data, error } = await createAdminClient().rpc("get_marketplace_total", {
    filters: databaseFilters(filters),
  });
  if (error) throw new Error("No pudimos contar los anuncios.");
  return z.number().int().nonnegative().parse(data);
}

const facet = z.array(z.object({ key: z.string(), label: z.string(), count: z.number().int().nonnegative() }));
const facets = z.object({ transmission: facet, style: facet, budget: facet, era: facet, brand: facet });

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
  return unstable_cache(() => readFacets(filters), ["marketplace-facets-v2", revision, JSON.stringify(filters)], {
    revalidate: 30,
  })();
}

async function readMarketplaceRevision(): Promise<string | null> {
  const { data, error } = await createAdminClient().rpc("get_marketplace_facet_revision");
  return !error && typeof data === "string" ? data : null;
}

export async function readExploreCounts(filters: MarketplaceFilterInput): Promise<ExploreCounts> {
  const normalized = databaseFilters(filters);
  if (normalized.location && "lat" in normalized.location) return readFacets(normalized);
  const revision = await readMarketplaceRevision();
  return revision === null ? readFacets(normalized) : cachedFacets(normalized, revision);
}

const suggestionFields = { id: z.string(), label: z.string() };
const suggestions = z.array(z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("brand"), ...suggestionFields }),
  z.object({ kind: z.literal("model"), ...suggestionFields, brand: z.object(suggestionFields) }),
])).max(8);

async function querySuggestions(query: string): Promise<Suggestion[]> {
  const { data, error } = await createAdminClient().rpc("get_marketplace_suggestions", { query });
  if (error) throw new Error("No pudimos consultar las sugerencias.");
  return suggestions.parse(data);
}

export async function readSuggestions(query: string): Promise<Suggestion[]> {
  if (typeof query !== "string") return [];
  const normalized = Array.from(query.trim()).slice(0, 80).join("")
    .normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase();
  if (Array.from(normalized).length < 2) return [];
  const revision = await readMarketplaceRevision();
  if (revision === null) return querySuggestions(normalized);
  return unstable_cache(() => querySuggestions(normalized), ["marketplace-suggestions-v1", revision, normalized], {
    revalidate: 30,
  })();
}
