import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import pg from "pg";
import { normalizeSpotImage } from "../src/lib/spot-image-normalization";
import { adminClient, anonymousClient, createConfirmedUser, deleteUsers, e2eEnv, setRolePrivileged } from "./support";

test("spots serialize competing claims and expose only approved media through the Data API", async () => {
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "spots-owner");
  const reviewers = await Promise.all([
    createConfirmedUser(admin, "spots-reviewer-a"), createConfirmedUser(admin, "spots-reviewer-b"),
  ]);
  const clients = [owner, ...reviewers].map(() => anonymousClient());
  const [ownerClient, ...staffClients] = clients;
  const db = new pg.Client({ connectionString: e2eEnv.databaseUrl });
  let spotId: string | undefined;
  let path: string | undefined;
  await db.connect();
  try {
    await Promise.all(reviewers.map(user => setRolePrivileged(user.id, "staff")));
    for (const [index, user] of [owner, ...reviewers].entries()) {
      expect((await clients[index].auth.signInWithPassword(user)).error).toBeNull();
    }
    const slug = `track-${crypto.randomUUID()}`;
    const created = await ownerClient.rpc("mutate_spot", { operation: "create", payload: {
      slug, title: "Track", description: "Public venue", category: "track", city: "Puebla", region: "Puebla",
    } });
    expect(created.error).toBeNull();
    spotId = created.data.spotId;
    const revisionId = created.data.revisionId;
    path = `${revisionId}/${crypto.randomUUID()}.webp`;
    const bytes = Buffer.from(readFileSync("e2e/fixtures/pixel.png.base64", "utf8").trim(), "base64");
    const bucket = "spot-media";
    const anon = anonymousClient();
    expect((await ownerClient.storage.from(bucket).upload(path, bytes, { contentType: "image/webp" })).error).not.toBeNull();
    const normalized = await normalizeSpotImage(bytes);
    if (!normalized.ok) throw new Error(normalized.error);
    expect((await admin.storage.from(bucket).upload(path, normalized.data.bytes, { contentType: "image/webp" })).error).toBeNull();
    expect((await anon.storage.from(bucket).download(path)).error).not.toBeNull();
    expect((await admin.rpc("get_public_spot_media_path", { target_media_id: crypto.randomUUID() })).data).toBeNull();
    expect((await ownerClient.rpc("mutate_spot", { operation: "attach_media", target_spot_id: spotId,
      payload: { path, altText: "Track entrance", sortOrder: 0 },
    })).error?.message).toBe("SPOT_INVALID_MEDIA");
    const attachment = {
      actor_id: owner.id, target_spot_id: spotId, target_revision_id: revisionId,
      object_path: path, alt_text: "Track entrance", sort_order: 0,
    };
    expect((await ownerClient.rpc("attach_normalized_spot_media", attachment)).error).not.toBeNull();
    expect((await admin.rpc("attach_normalized_spot_media", attachment)).error).toBeNull();
    expect((await ownerClient.rpc("mutate_spot", { operation: "submit", target_spot_id: spotId })).error).toBeNull();
    const queue = await staffClients[0].from("spots").select("id,spot_revisions!spot_revisions_spot_id_fkey!inner(id,status)")
      .eq("id", spotId).in("spot_revisions.status", ["submitted", "in_review"]).single();
    expect(queue.error).toBeNull();
    expect(queue.data?.spot_revisions).toEqual([{ id: revisionId, status: "submitted" }]);
    const results = await Promise.all(staffClients.map(client => client.rpc("mutate_spot", {
      operation: "claim", target_spot_id: spotId,
    })));
    const winner = results.findIndex(result => !result.error);
    expect(winner).toBeGreaterThanOrEqual(0);
    expect(results[1 - winner].error?.message).toBe("SPOT_INVALID_STATE");
    expect((await staffClients[1 - winner].rpc("mutate_spot", { operation: "approve", target_spot_id: spotId,
      payload: { revisionId },
    })).error?.message).toBe("SPOT_FORBIDDEN");
    expect((await staffClients[winner].rpc("mutate_spot", { operation: "approve", target_spot_id: spotId,
      payload: { revisionId },
    })).error).toBeNull();
    const result = await anon.rpc("get_public_spots", { target_slug: slug });
    expect(result.error).toBeNull();
    expect(result.data).toHaveLength(1);
    const [medium] = result.data[0].media;
    expect(medium).toEqual({ id: expect.any(String), altText: "Track entrance", sortOrder: 0 });
    expect((await anon.rpc("get_public_spot_media_path", { target_media_id: medium.id })).error).not.toBeNull();
    const publicPath = await admin.rpc("get_public_spot_media_path", { target_media_id: medium.id });
    expect(publicPath.data).toBe(path);
    expect((await admin.storage.from(bucket).createSignedUrl(publicPath.data, 120)).error).toBeNull();
    expect((await staffClients[winner].rpc("mutate_spot", { operation: "hide", target_spot_id: spotId,
      payload: { note: "Privacy review" },
    })).error).toBeNull();
    expect((await admin.rpc("get_public_spot_media_path", { target_media_id: medium.id })).data).toBeNull();
  } finally {
    if (path) await admin.storage.from("spot-media").remove([path]);
    try {
      if (spotId) {
        await db.query("delete from public.spot_audit where spot_id=$1", [spotId]);
        await db.query("update public.spots set published_revision_id=null where id=$1", [spotId]);
        await db.query("delete from public.spots where id=$1", [spotId]);
      }
      await deleteUsers(admin, [owner.id, ...reviewers.map(user => user.id)]);
    } finally {
      await db.end();
    }
  }
});
