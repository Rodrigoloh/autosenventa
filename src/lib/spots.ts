import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { PrivateSpot, PublicSpot, SpotAuditEvent, SpotQuery, SpotReport, SpotResult } from "@/lib/spots-types";
import { getViewer } from "@/lib/auth";
import { z } from "zod";

export async function queryPublicSpots(query: SpotQuery = {}): Promise<SpotResult<PublicSpot[]>> {
  const client = await createClient();
  const { data, error } = await client.rpc("get_public_spots", {
    target_slug: query.slug, target_city: query.city, target_category: query.category,
    search_text: query.search, page_size: query.limit, page_offset: query.offset,
  });
  if (error) return { ok: false, error: "SPOT_UNAVAILABLE" };
  const spots = data as PublicSpot[];
  return { ok: true, data: await Promise.all(spots.map(async spot => ({
    ...spot,
    media: await Promise.all(spot.media.map(async medium => ({
      ...medium, signedUrl: await getPublicSpotMediaUrl(medium.id),
    }))),
  }))) };
}

async function getPublicSpotMediaUrl(mediaId: string): Promise<string | null> {
  try {
    const admin = createAdminClient();
    const { data: path, error } = await admin.rpc("get_public_spot_media_path", { target_media_id: mediaId });
    if (error || typeof path !== "string") return null;
    const { data } = await admin.storage.from("spot-media").createSignedUrl(path, 120);
    return data?.signedUrl ?? null;
  } catch {
    return null;
  }
}

const privateFields = "id,slug,hidden,created_at,published_revision_id,spot_revisions!spot_revisions_spot_id_fkey(id,spot_id,status,reviewer_id,title,description,category,city,region,address,latitude,longitude,updated_at,spot_media(id,storage_path,alt_text,sort_order))";

export async function queryPrivateSpots(scope: "owner" | "staff", options: { id?: string; offset?: number; reviewQueue?: boolean } = {}): Promise<SpotResult<PrivateSpot[]>> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "SPOT_AUTH_REQUIRED" };
  if (scope === "staff" && viewer.role === "user") return { ok: false, error: "SPOT_FORBIDDEN" };
  if ((options.id && !z.uuid().safeParse(options.id).success) || (options.reviewQueue && scope !== "staff")) {
    return { ok: false, error: "SPOT_INVALID_INPUT" };
  }
  const client = await createClient();
  const fields = options.reviewQueue
    ? privateFields.replace("!spot_revisions_spot_id_fkey(", "!spot_revisions_spot_id_fkey!inner(")
    : privateFields;
  let query = client.from("spots").select(fields);
  if (scope === "owner") query = query.eq("owner_id", viewer.id);
  if (options.id) query = query.eq("id", options.id);
  if (options.reviewQueue) query = query.in("spot_revisions.status", ["submitted", "in_review"]);
  const offset = Math.max(0, Math.floor(options.offset ?? 0));
  const { data, error } = await query.order("created_at", { ascending: false }).order("id").range(offset, offset + 23);
  return error ? { ok: false, error: "SPOT_UNAVAILABLE" } : { ok: true, data: data as unknown as PrivateSpot[] };
}

export async function querySpotModeration(spotId?: string, offset = 0): Promise<SpotResult<{ reports: SpotReport[]; audit: SpotAuditEvent[] }>> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "SPOT_AUTH_REQUIRED" };
  if (viewer.role === "user") return { ok: false, error: "SPOT_FORBIDDEN" };
  if (spotId && !z.uuid().safeParse(spotId).success) return { ok: false, error: "SPOT_INVALID_INPUT" };
  const client = await createClient();
  const reports = client.from("spot_reports").select("id,spot_id,reason,details,status,created_at");
  const audit = client.from("spot_audit").select("id,spot_id,revision_id,report_id,actor_id,event,note,created_at");
  const start = Math.max(0, Math.floor(offset));
  const [reportResult, auditResult] = await Promise.all([
    (spotId ? reports.eq("spot_id", spotId) : reports.eq("status", "pending")).order("created_at").order("id").range(start, start + 23),
    (spotId ? audit.eq("spot_id", spotId) : audit).order("id", { ascending: false }).range(start, start + 23),
  ]);
  if (reportResult.error || auditResult.error) return { ok: false, error: "SPOT_UNAVAILABLE" };
  return { ok: true, data: { reports: reportResult.data as SpotReport[], audit: auditResult.data } };
}
