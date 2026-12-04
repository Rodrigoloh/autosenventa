import "server-only";

import type { PublicListing } from "@/lib/listing-detail";
import { createClient } from "@/lib/supabase/server";

type DetailRow = Omit<PublicListing, "publishedAt" | "updatedAt"> & {
  published_at: string | null;
  updated_at: string | null;
};

export async function getPublicListing(
  listingId: string,
  client?: Awaited<ReturnType<typeof createClient>>,
): Promise<PublicListing | null> {
  const supabase = client ?? await createClient();
  const { data, error } = await supabase.rpc("get_public_listing", { target_listing_id: listingId }).maybeSingle();
  if (error) throw new Error("No pudimos cargar la ficha pública.");
  if (!data) return null;
  const { published_at, updated_at, ...listing } = data as DetailRow;
  return { ...listing, publishedAt: published_at, updatedAt: updated_at };
}
