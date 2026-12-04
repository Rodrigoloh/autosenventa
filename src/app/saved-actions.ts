"use server";

import { unstable_noStore as noStore } from "next/cache";
import { z } from "zod";
import { getPublishedListings } from "@/lib/public-marketplace";
import type { ListSavedInput, ListSavedResult, SetSavedResult } from "@/lib/saved-listings";
import { createClient } from "@/lib/supabase/server";

const uuid = z.uuid();
const listInput = z.object({
  limit: z.number().int().min(1).max(50).default(20),
  cursor: z.object({ savedAt: z.iso.datetime({ offset: true }), listingId: uuid }).optional(),
});
const savedPage = z.object({
  rows: z.array(z.object({ listing_id: uuid, saved_at: z.string() })),
  hiddenCount: z.number().int().nonnegative(),
});

export async function setSaved(listingId: string, saved: boolean): Promise<SetSavedResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "AUTH_REQUIRED" };
  if (!uuid.safeParse(listingId).success || typeof saved !== "boolean") {
    return { ok: false, error: "NOT_FOUND" };
  }

  const { data, error } = await supabase.rpc("set_saved_listing", {
    target_listing_id: listingId,
    desired_saved: saved,
  });
  if (!error && (data === "SAVED" || data === "UNSAVED")) return { ok: true, saved: data === "SAVED" };
  if (!error && (data === "AUTH_REQUIRED" || data === "NOT_FOUND" || data === "RATE_LIMITED")) {
    return { ok: false, error: data };
  }
  return { ok: false, error: "UNKNOWN" };
}

export async function getSavedState(listingIds: string[]): Promise<Record<string, boolean>> {
  noStore();
  const ids = [...new Set(z.array(uuid).max(100).parse(listingIds))];
  if (!ids.length) return {};
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_saved_listing_state", {
    listing_ids: ids,
  });
  if (error) throw new Error("No pudimos consultar tus guardados.");
  const privateState = z.record(z.string(), z.boolean()).parse(data);
  return Object.fromEntries(ids.map((id) => [id, privateState[id.toLowerCase()] === true]));
}

export async function listSaved(input: ListSavedInput = {}): Promise<ListSavedResult> {
  noStore();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "AUTH_REQUIRED" };
  const parsed = listInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "UNKNOWN" };

  const { limit, cursor } = parsed.data;
  const { data, error } = await supabase.rpc("list_saved_listings", {
    page_size: limit,
    before_saved_at: cursor?.savedAt ?? null,
    before_listing_id: cursor?.listingId ?? null,
  });
  const page = savedPage.safeParse(data);
  if (error || !page.success) return { ok: false, error: "UNKNOWN" };

  const { rows, hiddenCount } = page.data;
  const visiblePage = rows.slice(0, limit);
  const last = visiblePage.at(-1);
  try {
    const summaries = await getPublishedListings(visiblePage.map((row) => row.listing_id));
    const summariesById = new Map(summaries.map((summary) => [summary.id, summary]));
    return {
      ok: true,
      hiddenCount,
      items: visiblePage.flatMap((row) => {
        const summary = summariesById.get(row.listing_id);
        return summary ? [{ ...summary, isSaved: true, savedAt: row.saved_at }] : [];
      }),
      nextCursor: rows.length > limit && last ? { savedAt: last.saved_at, listingId: last.listing_id } : null,
    };
  } catch {
    return { ok: false, error: "UNKNOWN" };
  }
}
