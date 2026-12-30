"use server";

import { cache } from "react";
import { z } from "zod";
import { getPublishedListings } from "@/lib/public-marketplace";
import { createClient } from "@/lib/supabase/server";
import type {
  EditorialAdminCommand, EditorialAdminState, EditorialPeriod, EditorialPick, EditorialResult, EditorialSource,
  HomeEditorialSelection, WeeklyPick,
} from "./contract";

type PickRow = { listingId: string; source: EditorialSource };
type WeeklyRow = PickRow & EditorialPeriod & { quote: string | null };
type SelectionRow = { weekly: WeeklyRow | null; premium: PickRow[]; featured: PickRow[]; nextRefreshAt: string; hero?: HomeEditorialSelection["hero"] };
type AdminRow = Omit<EditorialAdminState, "selection"> & { selection: SelectionRow };

const id = z.uuid();
const period = z.object({ startsAt: z.iso.datetime({ offset: true }), endsAt: z.iso.datetime({ offset: true }) });
const commandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("scheduleWeekly"), listingId: id, period, quote: z.string().trim().max(180).nullable() }),
  z.object({ type: z.literal("schedulePremium"), listingIds: z.array(id).max(4), period }),
  z.object({ type: z.literal("cancel"), scheduleId: id }),
]);

async function project(row: SelectionRow): Promise<HomeEditorialSelection> {
  const ids = [...(row.weekly ? [row.weekly.listingId] : []), ...row.premium.map((pick) => pick.listingId),
    ...row.featured.map((pick) => pick.listingId)];
  const listings = new Map((await getPublishedListings(ids)).map((listing) => [listing.id, listing]));
  const map = ({ listingId, source }: PickRow): EditorialPick[] => {
    const listing = listings.get(listingId);
    return listing ? [{ listing, source }] : [];
  };
  const weekly = row.weekly && map(row.weekly)[0];
  return {
    hero: row.hero,
    weekly: weekly && row.weekly ? { ...weekly, startsAt: row.weekly.startsAt, endsAt: row.weekly.endsAt, quote: row.weekly.quote } : null,
    premium: row.premium.flatMap(map),
    featured: row.featured.flatMap(map),
    nextRefreshAt: row.nextRefreshAt,
  };
}

const loadSelection = cache(async (): Promise<HomeEditorialSelection> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_home_editorial_selection");
  if (error || !data) throw new Error("No pudimos cargar la selección editorial.");
  return project(data as SelectionRow);
});

export async function getHomeEditorialSelection(): Promise<HomeEditorialSelection> {
  return loadSelection();
}

export async function getWeeklyPick(): Promise<WeeklyPick | null> {
  return (await loadSelection()).weekly;
}

export async function getPremiumPicks(): Promise<EditorialPick[]> {
  return (await loadSelection()).premium;
}

export async function getFeatured(): Promise<EditorialPick[]> {
  return (await loadSelection()).featured;
}

async function adminResult(name: string, args?: Record<string, unknown>): Promise<EditorialResult<EditorialAdminState>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error || !data) return { ok: false, code: error?.code === "42501" ? "AUTH_REQUIRED" : "UNKNOWN" };
  const result = data as EditorialResult<AdminRow>;
  if (!result.ok) return result;
  return { ok: true, data: { ...result.data, selection: await project(result.data.selection) } };
}

export async function getEditorialAdminState(): Promise<EditorialResult<EditorialAdminState>> {
  return adminResult("get_editorial_admin_state");
}

export async function updateEditorial(command: EditorialAdminCommand, expectedRevision: number): Promise<EditorialResult<EditorialAdminState>> {
  const parsed = commandSchema.safeParse(command);
  if (!parsed.success || !Number.isSafeInteger(expectedRevision) || expectedRevision < 0) return { ok: false, code: "INVALID" };
  const change = parsed.data;
  const scheduled = change.type === "cancel" ? null : change.period;
  return adminResult("update_editorial_selection", {
    expected_revision: expectedRevision,
    target_kind: change.type === "cancel" ? null : change.type === "scheduleWeekly" ? "weekly" : "premium",
    target_ids: change.type === "cancel" ? null : change.type === "scheduleWeekly" ? [change.listingId] : change.listingIds,
    starts_at: scheduled?.startsAt ?? null,
    ends_at: scheduled?.endsAt ?? null,
    target_quote: change.type === "scheduleWeekly" ? change.quote : null,
    cancel_id: change.type === "cancel" ? change.scheduleId : null,
  });
}
