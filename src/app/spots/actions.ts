"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { MAX_SPOT_UPLOAD_BYTES, normalizeSpotImage } from "@/lib/spot-image-normalization";
import { createClient } from "@/lib/supabase/server";
import { spotErrors, type SpotCommand, type SpotError, type SpotResult, type SpotWriteResult } from "@/lib/spots-types";

export async function mutateSpotAction(command: SpotCommand): Promise<SpotResult<SpotWriteResult>> {
  if (!command || typeof command.operation !== "string" ||
      ("spotId" in command && !z.uuid().safeParse(command.spotId).success)) {
    return { ok: false, error: "SPOT_INVALID_INPUT" };
  }
  const client = await createClient();
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError || !auth.user) return { ok: false, error: "SPOT_AUTH_REQUIRED" };
  const { data, error } = await client.rpc("mutate_spot", {
    operation: command.operation,
    target_spot_id: "spotId" in command ? command.spotId : undefined,
    payload: "payload" in command ? command.payload : {},
  });
  if (error) {
    const code = spotErrors.find((value): value is Exclude<SpotError, "SPOT_UNAVAILABLE"> => value === error.message);
    return { ok: false, error: code ?? "SPOT_UNAVAILABLE" };
  }
  for (const path of ["/comunidad", "/spots", "/cuenta/spots", "/staff/spots"]) revalidatePath(path);
  revalidatePath("/spots/[slug]", "page");
  return { ok: true, data: data as SpotWriteResult };
}

const uploadFields = z.object({
  spotId: z.uuid(),
  revisionId: z.uuid(),
  altText: z.string().trim().min(1).max(200),
  sortOrder: z.preprocess(value => typeof value === "string" && /^[0-7]$/.test(value) ? Number(value) : value,
    z.number().int().min(0).max(7)),
});

export async function uploadSpotMediaAction(form: FormData): Promise<SpotResult<{
  spotId: string; revisionId: string; mediaId: string; width: number; height: number;
}>> {
  if (!(form instanceof FormData)) return { ok: false, error: "SPOT_INVALID_INPUT" };
  const fields = uploadFields.safeParse(Object.fromEntries(form));
  if (!fields.success) return { ok: false, error: "SPOT_INVALID_INPUT" };
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { ok: false, error: "SPOT_MEDIA_FILE_REQUIRED" };
  if (file.size > MAX_SPOT_UPLOAD_BYTES) return { ok: false, error: "SPOT_MEDIA_TOO_LARGE" };
  const { spotId, revisionId, altText, sortOrder } = fields.data;
  const client = await createClient();
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError || !auth.user) return { ok: false, error: "SPOT_AUTH_REQUIRED" };

  const { data: spot, error: spotError } = await client.from("spots").select("id")
    .eq("id", spotId).eq("owner_id", auth.user.id).maybeSingle();
  if (spotError) return { ok: false, error: "SPOT_UNAVAILABLE" };
  if (!spot) return { ok: false, error: "SPOT_FORBIDDEN" };
  const { data: revision, error: revisionError } = await client.from("spot_revisions").select("id")
    .eq("id", revisionId).eq("spot_id", spotId).in("status", ["draft", "changes_requested"]).maybeSingle();
  if (revisionError) return { ok: false, error: "SPOT_UNAVAILABLE" };
  if (!revision) return { ok: false, error: "SPOT_INVALID_STATE" };

  const normalized = await normalizeSpotImage(new Uint8Array(await file.arrayBuffer()));
  if (!normalized.ok) return normalized;
  const { bytes, width, height } = normalized.data;
  const path = `${revisionId}/${crypto.randomUUID()}.webp`;
  const admin = createAdminClient();
  const bucket = admin.storage.from("spot-media");
  const upload = await bucket.upload(path, bytes, { contentType: "image/webp", upsert: false });
  if (upload.error) return { ok: false, error: "SPOT_UNAVAILABLE" };

  const { data, error } = await admin.rpc("attach_normalized_spot_media", {
    actor_id: auth.user.id, target_spot_id: spotId, target_revision_id: revisionId,
    object_path: path, alt_text: altText, sort_order: sortOrder,
  });
  if (error) {
    const code = spotErrors.find(value => value === error.message);
    // A network error can leave the transaction outcome unknown. The cleanup job
    // removes only confirmed orphans, so never remove the object in that case.
    if (code) await bucket.remove([path]);
    return { ok: false, error: code ?? "SPOT_UNAVAILABLE" };
  }
  revalidatePath("/cuenta/spots");
  return { ok: true, data: { spotId, revisionId, mediaId: data.mediaId, width, height } };
}
