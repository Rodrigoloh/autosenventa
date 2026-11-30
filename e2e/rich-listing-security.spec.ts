import { expect, test } from "@playwright/test";
import pg from "pg";
import { adminClient, anonymousClient, createConfirmedUser, deleteUsers, e2eEnv } from "./support";

test("rich API keeps identities, VIN and documents private; status races preserve data", async () => {
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "rich-security-owner");
  const other = await createConfirmedUser(admin, "rich-security-other");
  const client = anonymousClient();
  const stranger = anonymousClient();
  expect((await client.auth.signInWithPassword(owner)).error).toBeNull();
  expect((await stranger.auth.signInWithPassword(other)).error).toBeNull();
  const id = crypto.randomUUID();
  const commentId = crypto.randomUUID();
  const documentPath = `${id}/${crypto.randomUUID()}.pdf`;
  const blocker = new pg.Client({ connectionString: e2eEnv.databaseUrl });
  const saver = new pg.Client({ connectionString: e2eEnv.databaseUrl });
  try {
    expect((await admin.from("listings").insert({ id, owner_id: owner.id, title: "Security", status: "draft" })).error).toBeNull();
    expect((await admin.from("listing_equipment").insert({ listing_id: id, name: "Original" })).error).toBeNull();
    expect((await admin.from("listing_ownership_details").insert({ listing_id: id, vin: "JH4KA8260MC000000" })).error).toBeNull();
    expect((await client.storage.from("listing-documents").upload(documentPath, Buffer.from("%PDF-1.4\nprivate"), { contentType: "application/pdf" })).error).toBeNull();
    for (const reader of [anonymousClient(), stranger]) {
      expect((await reader.storage.from("listing-documents").download(documentPath)).error).not.toBeNull();
      expect((await reader.storage.from("listing-documents").createSignedUrl(documentPath, 60)).error).not.toBeNull();
    }
    expect((await client.storage.from("listing-documents").download(documentPath)).error).toBeNull();

    await blocker.connect(); await saver.connect();
    await blocker.query("begin");
    // Privileged fixture transition; the RPC under test still runs as the owner.
    await blocker.query("select set_config('app.status_transition','allowed',true)");
    await blocker.query("update public.listings set status='published' where id=$1", [id]);
    await saver.query("begin");
    await saver.query("set local role authenticated");
    await saver.query("select set_config('request.jwt.claim.sub',$1,true)", [owner.id]);
    const pending = saver.query("select public.save_listing_rich($1,'{}')", [id]).then(() => null, (error: Error) => error);
    const saverPid = (await blocker.query("select pid from pg_stat_activity where pid<>pg_backend_pid() and query like 'select public.save_listing_rich%' and wait_event_type='Lock'")).rows;
    // Poll the actual lock, rather than assuming timing between the two sessions.
    if (!saverPid.length) await expect.poll(async () => {
      await blocker.query("select pg_stat_clear_snapshot()");
      return (await blocker.query("select count(*)::int n from pg_stat_activity where query like 'select public.save_listing_rich%' and wait_event_type='Lock'")).rows[0].n;
    }).toBeGreaterThan(0);
    await blocker.query("commit");
    expect((await pending)?.message).toContain("Listing not editable");
    await saver.query("rollback");
    expect((await admin.from("listing_equipment").select("name").eq("listing_id", id).single()).data?.name).toBe("Original");

    expect((await admin.from("listing_comments").insert({ id: commentId, listing_id: id, author_id: owner.id, body: "Public comment" })).error).toBeNull();
    expect((await stranger.rpc("toggle_listing_comment_vote", { target_comment_id: commentId })).error).toBeNull();
    expect((await stranger.rpc("report_listing_comment", { target_comment_id: commentId, target_reason: "spam" })).error).toBeNull();
    for (const reader of [anonymousClient(), stranger]) {
      for (const table of ["listing_comments", "listing_comment_votes", "listing_comment_reports", "listing_comment_moderation_events", "listing_ownership_details", "listing_videos"]) {
        const result = await reader.from(table).select("*");
        expect(result.error !== null || result.data?.length === 0).toBe(true);
      }
      const comments = await reader.rpc("get_public_listing_comments", { target_listing_id: id });
      expect(comments.error).toBeNull();
      expect(JSON.stringify(comments.data)).not.toContain(owner.id);
      expect(JSON.stringify(comments.data)).not.toContain(other.id);
      expect(comments.data[0]).toMatchObject({ author_username: owner.username, vote_count: 1, can_edit: false });
      const rich = await reader.rpc("get_public_listing_rich", { target_listing_id: id });
      expect(JSON.stringify(rich.data)).not.toContain("JH4KA8260MC000000");
      expect(JSON.stringify(rich.data)).not.toContain(documentPath);
    }
    expect((await client.rpc("get_public_listing_comments", { target_listing_id: id })).data[0].can_edit).toBe(true);
  } finally {
    await blocker.query("rollback").catch(() => undefined);
    await saver.query("rollback").catch(() => undefined);
    await blocker.end(); await saver.end();
    await admin.storage.from("listing-documents").remove([documentPath]);
    await admin.from("listings").delete().eq("id", id);
    await deleteUsers(admin, [owner.id, other.id]);
  }
});
