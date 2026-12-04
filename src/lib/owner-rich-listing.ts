import type { RichListingData } from "@/lib/listing-detail";
import { EMPTY_RICH } from "@/lib/listing-detail";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;
type Row = Record<string, unknown>;

/**
 * Ficha enriquecida del dueño, con la misma forma que get_public_listing_rich, para que la vista previa
 * se vea igual que el detalle público. Solo lee (las tablas ya son legibles por el dueño, como en Editar).
 */
export async function getOwnerRichListing(supabase: Client, listingId: string): Promise<RichListingData> {
  const [ownership, documentation, equipment, modifications, flaws, services, included, videos] = await Promise.all([
    supabase.from("listing_ownership_details").select("*").eq("listing_id", listingId).maybeSingle(),
    supabase.from("listing_documentation").select("*").eq("listing_id", listingId).maybeSingle(),
    supabase.from("listing_equipment").select("*").eq("listing_id", listingId).order("sort_order"),
    supabase.from("listing_modifications").select("*").eq("listing_id", listingId).order("sort_order"),
    supabase.from("listing_flaws").select("*").eq("listing_id", listingId).order("sort_order"),
    supabase.from("listing_service_records").select("*").eq("listing_id", listingId).order("service_date", { ascending: false, nullsFirst: false }).order("sort_order"),
    supabase.from("listing_included_items").select("*").eq("listing_id", listingId).order("sort_order"),
    supabase.from("listing_videos").select("*").eq("listing_id", listingId).eq("status", "ready").order("sort_order"),
  ]);
  const o = ownership.data as Row | null;
  const strip = (rows: unknown, extra: string[] = []) => ((rows ?? []) as Row[]).map((row) => {
    const copy = { ...row };
    for (const key of ["listing_id", ...extra]) delete copy[key];
    return copy;
  });
  const doc = documentation.data as Row | null;
  if (doc) { delete doc.listing_id; delete doc.updated_at; }
  const vin = typeof o?.vin === "string" ? o.vin : null;
  return {
    ...EMPTY_RICH,
    ownership: o ? {
      ownedSinceMonth: (o.owned_since_month as number | null) ?? null,
      ownedSinceYear: (o.owned_since_year as number | null) ?? null,
      knownOwnerCount: String(o.known_owner_count ?? "unknown"),
      ownershipNotes: (o.ownership_notes as string | null) ?? null,
      originalityStatus: String(o.originality_status ?? "unknown"),
      vinMasked: vin ? `${"*".repeat(11)}${vin.slice(-6)}` : null,
    } : null,
    documentation: doc as RichListingData["documentation"],
    equipment: strip(equipment.data) as RichListingData["equipment"],
    modifications: strip(modifications.data) as RichListingData["modifications"],
    flaws: strip(flaws.data) as RichListingData["flaws"],
    serviceRecords: strip(services.data) as RichListingData["serviceRecords"],
    includedItems: strip(included.data) as RichListingData["includedItems"],
    videos: strip(videos.data, ["storage_path"]) as RichListingData["videos"],
  };
}
