"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getMarketplacePage } from "@/lib/marketplace-queries";
import { parseMarketplaceFilters, type MarketplaceFilterInput, type MarketplaceOrder } from "@/lib/marketplace-filters";
import { municipalityIdSchema, type MunicipalitySuggestion } from "@/lib/marketplace-location";

const validatedMunicipality = z.object({ id: municipalityIdSchema, name: z.string(), state: z.string() });

export async function searchMunicipalities(query: string): Promise<MunicipalitySuggestion[]> {
  if (typeof query !== "string" || query.trim().length < 2) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_marketplace_municipalities", { query: query.trim().slice(0, 100) });
  if (error) throw new Error("No pudimos consultar los municipios.");
  return z.array(validatedMunicipality).parse(data);
}

export async function getMunicipalityById(id: string): Promise<MunicipalitySuggestion | null> {
  const parsed = municipalityIdSchema.safeParse(id);
  if (!parsed.success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_marketplace_municipality", { target_id: parsed.data }).maybeSingle();
  if (error) throw new Error("No pudimos consultar el municipio.");
  return data === null ? null : validatedMunicipality.parse(data);
}

// Send precise coordinates in Server Action arguments. They never enter a URL or a shared cache.
export async function getCatalogWithLocation(
  input: MarketplaceFilterInput,
  options: { order?: MarketplaceOrder; page?: number } = {},
) {
  const parsed = parseMarketplaceFilters({
    q: input.q, marca: input.brand, modelo: input.model, estilo: input.style, presupuesto: input.budget,
    epoca: input.era, transmision: input.transmission, orden: options.order, pagina: String(options.page ?? 1),
  });
  // Rangos libres (BR-34): se validan igual que en la URL.
  const bounds = parseMarketplaceFilters({
    anio_min: input.yearMin?.toString(), anio_max: input.yearMax?.toString(),
    precio_min: input.priceMin?.toString(), precio_max: input.priceMax?.toString(),
  });
  return getMarketplacePage({
    ...parsed, yearMin: bounds.yearMin, yearMax: bounds.yearMax, priceMin: bounds.priceMin, priceMax: bounds.priceMax, location: input.location,
  });
}

export async function setListingMunicipality(listingId: string, municipalityId: string): Promise<
  { ok: true } | { ok: false; code: "INVALID" | "AUTH_REQUIRED" | "NOT_EDITABLE" | "UNKNOWN" }
> {
  if (!z.uuid().safeParse(listingId).success || !municipalityIdSchema.safeParse(municipalityId).success) {
    return { ok: false, code: "INVALID" };
  }
  const supabase = await createClient();
  const { data: viewer } = await supabase.auth.getUser();
  if (!viewer.user) return { ok: false, code: "AUTH_REQUIRED" };
  const { data, error } = await supabase.from("listings").update({ municipality_id: municipalityId })
    .eq("id", listingId).eq("owner_id", viewer.user.id).in("status", ["draft", "changes_requested"]).select("id").maybeSingle();
  if (error?.code === "23503") return { ok: false, code: "INVALID" };
  if (error) return { ok: false, code: "UNKNOWN" };
  return data ? { ok: true } : { ok: false, code: "NOT_EDITABLE" };
}
