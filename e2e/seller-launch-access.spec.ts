import { expect, test } from "@playwright/test";
import { adminClient, anonymousClient, createConfirmedUser, deleteUsers, setRolePrivileged } from "./support";

test("seller access keeps applications private and allows a single invite redemption", async () => {
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "seller-program-applicant");
  const reviewer = await createConfirmedUser(admin, "seller-program-reviewer");
  const invitee = await createConfirmedUser(admin, "seller-program-invitee");
  const outsider = await createConfirmedUser(admin, "seller-program-outsider");
  const path = owner.id + "/sample.webp";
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
    const review = await staff.rpc("review_seller_application", { target_id: id, target_decision: "approved", target_reason: null });
    expect(review.error).toBeNull();
    expect(review.data).toMatchObject({ ok: true, data: { status: "approved" } });
    const issued = await applicant.rpc("issue_seller_invites");
    expect(issued.error).toBeNull();
    expect(issued.data?.data).toHaveLength(3);
    const code = issued.data.data[0].code;
    const first = await invited.rpc("redeem_seller_invite", { target_code: code });
    expect(first.data).toMatchObject({ ok: true, data: { source: "invite" } });
    expect((await other.rpc("redeem_seller_invite", { target_code: code })).data).toMatchObject({ ok: false, code: "INVALID_INVITE" });
  } finally {
    await admin.storage.from("seller-applications").remove([path]);
    await deleteUsers(admin, [owner.id, reviewer.id, invitee.id, outsider.id]);
  }
});
