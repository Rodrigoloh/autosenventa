import "server-only";

import { unstable_cache } from "next/cache";
import { z } from "zod";
import { BODY_STYLES } from "@/lib/listing-validation";
import {
  BUDGET_RANGES, ERA_RANGES, rangeBounds, TRANSMISSION_FACETS, type ExploreCounts, type MarketplaceFilterInput, type MarketplaceFilters, type Suggestion,
} from "@/lib/marketplace-filters";
import { marketplaceLocationSchema } from "@/lib/marketplace-location";
import { getCompletenessScores } from "@/lib/listing-completeness-mock.server";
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
    transmission: TRANSMISSION_FACETS.find((option) => option.key === input?.transmission)?.key,
    budget: rangeBounds(BUDGET_RANGES, input?.budget),
    era: rangeBounds(ERA_RANGES, input?.era),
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

async function readCatalogPage(filters: MarketplaceFilters, page: number, pageSize: number) {
  const { data, error } = await createAdminClient().rpc("get_marketplace_catalog", {
    filters: databaseFilters(filters),
    // «Más completos» todavía no existe en el RPC (BR-28): se pide por recientes y se ordena aquí.
    sort_order: filters.order === "most_complete" ? "newest" : filters.order,
    requested_page: page,
    page_size: pageSize,
  });
  if (error) throw new Error("No pudimos consultar el catálogo público.");
  return pageSchema.parse(data);
}

/**
 * Simulado hasta BR-28: para «Más completos» se leen todos los ids filtrados (en páginas de 50, máximo 20),
 * se ordenan por puntaje y luego por recientes, y se pagina aquí. Con el RPC real esto se borra.
 */
async function readCompletePage(filters: MarketplaceFilters, pageSize: number) {
  const first = await readCatalogPage(filters, 1, 50);
  const pages = Math.min(20, Math.ceil(first.total / 50));
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, index) => readCatalogPage(filters, index + 2, 50)));
  const ids = [first, ...rest].flatMap((page) => page.ids);
  const distanceKm = Object.assign({}, first.distanceKm, ...rest.map((page) => page.distanceKm));
  const scores = await getCompletenessScores(ids);
  const ranked = ids.map((id, index) => ({ id, index, score: scores.get(id) ?? 0 })).sort((a, b) => b.score - a.score || a.index - b.index);
  const pageCount = Math.max(1, Math.ceil(first.total / pageSize));
  const page = Math.min(filters.page, pageCount);
  return { total: first.total, page, brands: first.brands, models: first.models, distanceKm, ids: ranked.slice((page - 1) * pageSize, page * pageSize).map((item) => item.id) };
}

export async function getMarketplacePage(filters: MarketplaceFilters, pageSize = 12) {
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) throw new RangeError("pageSize debe estar entre 1 y 50");
  const { ids, distanceKm, ...page } = filters.order === "most_complete"
    ? await readCompletePage(filters, pageSize)
    : await readCatalogPage(filters, filters.page, pageSize);
  const [summaries, scores] = await Promise.all([getPublishedListings(ids), getCompletenessScores(ids)]);
  const listings = new Map(summaries.map((listing) => [listing.id, listing]));
  const items = ids.flatMap((id) => {
    const listing = listings.get(id);
    return listing ? [{ ...listing, distanceKm: distanceKm[id] ?? null, completenessScore: scores.get(id) }] : [];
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
