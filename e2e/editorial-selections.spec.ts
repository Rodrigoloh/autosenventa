import { expect, test } from "@playwright/test";
import { adminClient, anonymousClient, createConfirmedUser, deleteUsers, setRolePrivileged } from "./support";

test("editorial projections are public, disjoint and exclude private administration", async () => {
  const admin = adminClient();
  const outsider = await createConfirmedUser(admin, "editorial-outsider");
  try {
    await setRolePrivileged(outsider.id, "admin");
    const guest = anonymousClient();
    const { data, error } = await guest.rpc("get_home_editorial_selection");
    expect(error).toBeNull();
    expect(data).toMatchObject({ premium: expect.any(Array), featured: expect.any(Array), nextRefreshAt: expect.any(String) });
    expect(data.premium.length).toBeLessThanOrEqual(4);
    expect(data.featured.length).toBeLessThanOrEqual(6);
    const entries = [data.weekly, ...data.premium, ...data.featured].filter(Boolean);
    expect(new Set(entries.map((entry) => entry.listingId)).size).toBe(entries.length);
    expect(JSON.stringify(data)).not.toMatch(/actorId|quote.*actorId|audit|schedules/);
    expect((await guest.rpc("get_editorial_admin_state")).error).toBeTruthy();

    const viewer = anonymousClient();
    expect((await viewer.auth.signInWithPassword({ email: outsider.email, password: outsider.password })).error).toBeNull();
    // BR-33 (paridad): todo admin lee el estado editorial; solo los operadores (o superadmin) pueden editar.
    expect((await viewer.rpc("get_editorial_admin_state")).data).toMatchObject({ ok: true, data: { canEdit: false } });
    const staffer = await createConfirmedUser(admin, "editorial-staff");
    try {
      await setRolePrivileged(staffer.id, "staff");
      const staffClient = anonymousClient();
      expect((await staffClient.auth.signInWithPassword({ email: staffer.email, password: staffer.password })).error).toBeNull();
      expect((await staffClient.rpc("get_editorial_admin_state")).data).toMatchObject({ ok: false, code: "FORBIDDEN" });
    } finally { await deleteUsers(admin, [staffer.id]); }
  } finally {
    await deleteUsers(admin, [outsider.id]);
  }
});
