import { expect, test } from "@playwright/test";
import { Client } from "pg";
import { adminClient, anonymousClient, createConfirmedUser, deleteUsers, e2eEnv, setRolePrivileged } from "./support";

test("seller access keeps applications private and allows a single invite redemption", async () => {
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "seller-program-applicant");
  const reviewer = await createConfirmedUser(admin, "seller-program-reviewer");
  const invitee = await createConfirmedUser(admin, "seller-program-invitee");
  const outsider = await createConfirmedUser(admin, "seller-program-outsider");
  const path = owner.id + "/sample.webp";
  const otherPath = outsider.id + "/sample.webp";
  try {
    await setRolePrivileged(reviewer.id, "staff");
    const sessions = await Promise.all([owner, reviewer, invitee, outsider].map(async (account) => {
      const client = anonymousClient();
      expect((await client.auth.signInWithPassword({ email: account.email, password: account.password })).error).toBeNull();
      return client;
    }));
    const [applicant, staff, invited, other] = sessions;
    const { error: uploadError } = await admin.storage.from("seller-applications").upload(path, Buffer.from("test-only private object"), {contentType:"image/webp"});
    expect(uploadError).toBeNull();
    expect((await other.storage.from("seller-applications").download(path)).error).toBeTruthy();
    expect((await other.rpc("list_seller_applications")).data).toMatchObject({ ok: false, code: "FORBIDDEN" });
    const { data: application, error } = await applicant.rpc("apply_to_sell", {
      target_brand: "Mazda", target_model: "MX-5", target_year: 1990,
      target_city: "Puebla", target_description: "Solicitud privada de un vendedor de prueba.", target_photo: path,
    });
    expect(error).toBeNull();
    expect(application).toMatchObject({ ok: true, data: { status: "pending" } });
    const id = application.data.id;
    const approval = { target_id: id, target_decision: "approved", target_reason: "Documentacion revisada" };
    expect((await staff.rpc("list_seller_applications")).data).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect((await staff.rpc("review_seller_application", approval)).data).toMatchObject({ ok: false, code: "FORBIDDEN" });
    await setRolePrivileged(reviewer.id, "admin");
    const pendingPage = await staff.rpc("list_seller_applications");
    expect(pendingPage.data?.data?.items).toEqual(expect.arrayContaining([expect.objectContaining({ id, photoPath: path })]));
    const review = await staff.rpc("review_seller_application", approval);
    expect(review.error).toBeNull();
    expect(review.data).toMatchObject({ ok: true, data: { status: "approved" } });
    const issued = await applicant.rpc("issue_seller_invites");
    expect(issued.error).toBeNull();
    expect(issued.data?.data).toHaveLength(3);
    const code = issued.data.data[0].code;
    const listed = await applicant.rpc("get_my_seller_invites");
    expect(listed.data?.data).toEqual(expect.arrayContaining([expect.objectContaining({ id: issued.data.data[0].id, code })]));
    expect((await other.rpc("get_my_seller_invites")).data).toEqual({ ok: true, data: [] });
    const first = await invited.rpc("redeem_seller_invite", { target_code: code });
    expect(first.data).toMatchObject({ ok: true, data: { source: "invite" } });
    const used = await applicant.rpc("get_my_seller_invites");
    expect(used.data?.data).toEqual(expect.arrayContaining([expect.objectContaining({ id: issued.data.data[0].id, code: null })]));
    expect((await other.rpc("redeem_seller_invite", { target_code: code })).data).toMatchObject({ ok: false, code: "INVALID_INVITE" });
    expect((await admin.storage.from("seller-applications").upload(otherPath, Buffer.from("private test object"), { contentType: "image/webp" })).error).toBeNull();
    const subsequent = await other.rpc("apply_to_sell", {
      target_brand: "Ford", target_model: "Bronco", target_year: 1973,
      target_city: "Puebla", target_description: "Segunda solicitud privada en la prueba.", target_photo: otherPath,
    });
    expect(subsequent.data).toMatchObject({ ok: true, data: { status: "pending" } });
    const reason = "Falta comprobar la procedencia";
    const denied = await staff.rpc("review_seller_application", {
      target_id: subsequent.data.data.id, target_decision: "rejected", target_reason: reason,
    });
    expect(denied.data).toMatchObject({ ok: true, data: { status: "rejected" } });
    const rejectedPage = await staff.rpc("list_seller_applications", { target_status: "rejected" });
    expect(rejectedPage.data?.data?.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: subsequent.data.data.id, reason }),
    ]));
  } finally {
    await admin.storage.from("seller-applications").remove([path, otherPath]);
    await deleteUsers(admin, [owner.id, reviewer.id, invitee.id, outsider.id]);
  }
});

test("full weekly quota queues submitted listings and staff approves in arrival order", async () => {
  test.skip(e2eEnv.target !== "local", "Weekly quota fixtures require an isolated local database");
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "seller-quota-owner");
  const reviewer = await createConfirmedUser(admin, "seller-quota-reviewer");
  const db = new Client({ connectionString: e2eEnv.databaseUrl });
  await db.connect();
  const { rows: [settings] } = await db.query("select enabled, weekly_limit, active_limit from seller_access_private.settings");
  const publishedIds: string[] = [];
  try {
    await setRolePrivileged(reviewer.id, "staff");
    await db.query("insert into seller_access_private.access(user_id,source) values($1,'legacy')", [owner.id]);
    const capacity = await db.query("select count(*)::integer as count from seller_access_private.first_publications where published_at >= seller_access_private.week_start() at time zone 'America/Mexico_City'");
    const limit = capacity.rows[0].count + 1;
    await db.query("update seller_access_private.settings set enabled=true, weekly_limit=$1, active_limit=3", [limit]);
    const title = "Cupo semanal " + crypto.randomUUID().slice(0, 8);
    const seeded = await admin.from("listings").insert({ owner_id: owner.id, status: "published", title, variant: "Ocupado", published_at: new Date().toISOString() }).select("id").single();
    expect(seeded.error).toBeNull();
    const blocker = seeded.data!.id;
    publishedIds.push(blocker);

    const seller = anonymousClient();
    const staff = anonymousClient();
    expect((await seller.auth.signInWithPassword({ email: owner.email, password: owner.password })).error).toBeNull();
    expect((await staff.auth.signInWithPassword({ email: reviewer.email, password: reviewer.password })).error).toBeNull();
    // Seed submitted rows as privileged fixtures and exercise the real review RPCs via Data API.
    const submitted = await admin.from("listings").insert([
      { owner_id: owner.id, status: "submitted", title, variant: "Primero", submitted_at: new Date(Date.now() - 60000).toISOString() },
      { owner_id: owner.id, status: "submitted", title, variant: "Segundo", submitted_at: new Date().toISOString() },
    ]).select("id,variant");
    expect(submitted.error).toBeNull();
    const first = submitted.data!.find(({ variant }) => variant === "Primero")!.id;
    const second = submitted.data!.find(({ variant }) => variant === "Segundo")!.id;
    for (const id of [first, second]) {
      await db.query("insert into public.listing_submissions(listing_id,submitted_by,attest_owner_authorized,attest_information_truthful,attest_modifications_and_issues_disclosed,attest_legal_documentation,attestation_version) values($1,$2,true,true,true,true,'v1')", [id, owner.id]);
      expect((await staff.rpc("claim_listing_for_review", { target_listing_id: id })).data).toEqual([{ success: true, conflict_code: null }]);
    }
    const queue = await seller.rpc("get_weekly_queue", { target_ids: [second, first] });
    expect(queue.error).toBeNull();
    expect(queue.data.data.map(({ listingId }: { listingId: string }) => listingId)).toEqual([first, second]);
    expect(Date.parse(queue.data.data[0].opensAt)).toBeGreaterThan(Date.now());
    expect((await staff.rpc("get_weekly_queue", { target_ids: [first] })).data).toEqual({ ok: true, data: [] });

    const approve = (id: string) => staff.rpc("decide_listing_review", { target_listing_id: id, target_decision: "approved" });
    expect((await approve(first)).error?.message).toBe("SELLER_WEEKLY_LIMIT");
    await db.query("update seller_access_private.first_publications set published_at=now()-interval '7 days' where listing_id=$1", [blocker]);
    expect((await approve(second)).error?.message).toBe("SELLER_WEEKLY_QUEUE_ORDER");
    expect((await approve(first)).data).toEqual([{ success: true, conflict_code: null }]);
    publishedIds.push(first);
    const remaining = await seller.rpc("get_weekly_queue", { target_ids: [first, second] });
    expect(remaining.data.data.map(({ listingId }: { listingId: string }) => listingId)).toEqual([second]);
  } finally {
    await db.query("delete from seller_access_private.first_publications where listing_id=any($1::uuid[])", [publishedIds]);
    await db.query("update seller_access_private.settings set enabled=$1,weekly_limit=$2,active_limit=$3", [settings.enabled, settings.weekly_limit, settings.active_limit]);
    await db.query("delete from public.listings where owner_id=$1", [owner.id]);
    await db.end();
    await deleteUsers(admin, [owner.id, reviewer.id]);
  }
});