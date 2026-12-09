import { expect, test } from "@playwright/test";
import pg from "pg";
import { adminClient, anonymousClient, createConfirmedUser, deleteUsers, e2eEnv, setRolePrivileged } from "./support";

test("staff operations separate ordinary, moderator and administrator permissions", async () => {
  test.skip(e2eEnv.target !== "local", "This test changes the seller settings in the isolated database");
  const admin = adminClient();
  const operator = await createConfirmedUser(admin, "br27-admin");
  const moderator = await createConfirmedUser(admin, "br27-staff");
  const member = await createConfirmedUser(admin, "br27-member");
  const db = new pg.Client({ connectionString: e2eEnv.databaseUrl });
  await db.connect();
  const { rows: [previous] } = await db.query("select enabled,weekly_limit,active_limit,invite_limit from seller_access_private.settings");
  try {
    await setRolePrivileged(operator.id, "admin");
    await setRolePrivileged(moderator.id, "staff");
    const [asAdmin, asStaff, asUser] = await Promise.all([operator, moderator, member].map(async (account) => {
      const client = anonymousClient();
      expect((await client.auth.signInWithPassword({ email: account.email, password: account.password })).error).toBeNull();
      return client;
    }));

    expect((await anonymousClient().rpc("get_staff_dashboard")).error).toBeTruthy();
    expect((await asUser.rpc("get_staff_dashboard")).data).toEqual({ ok: false, code: "FORBIDDEN" });
    const dashboard = await asStaff.rpc("get_staff_dashboard");
    expect(dashboard.error).toBeNull();
    expect(dashboard.data).toMatchObject({ ok: true, data: {
      queue: { pending: expect.any(Number), mine: expect.any(Number) },
      pendingSellerApplications: expect.any(Number), reportedComments: expect.any(Number),
      activePublished: expect.any(Number), newPublishedThisWeek: expect.any(Number), newUsersLast7Days: expect.any(Number),
      oldestPending: expect.any(Array), recentStaffActions: expect.any(Array),
      weeklyQuota: { used: expect.any(Number), total: previous.weekly_limit, enabled: previous.enabled },
    } });
    expect(dashboard.data.data.oldestPending.length).toBeLessThanOrEqual(10);
    expect(dashboard.data.data.recentStaffActions.length).toBeLessThanOrEqual(20);
    expect((await asStaff.rpc("list_users_with_roles")).data).toEqual({ ok: false, code: "FORBIDDEN" });
    expect((await asStaff.rpc("get_seller_program_settings")).data).toEqual({ ok: false, code: "FORBIDDEN" });
    const directory = await asAdmin.rpc("list_users_with_roles", { query: member.username!.toUpperCase() });
    expect(directory.data).toMatchObject({ ok: true, data: { items: [{ id: member.id, role: "user" }], nextOffset: null } });
    expect(directory.data.data.items[0]).not.toHaveProperty("email");

    const change = { target_user: member.id, target_role: "staff", target_reason: "Permiso operativo de prueba" };
    expect((await asStaff.rpc("set_user_role", change)).data).toEqual({ ok: false, code: "FORBIDDEN" });
    expect((await asAdmin.rpc("set_user_role", change)).data).toEqual({ ok: true, data: { userId: member.id, role: "staff" } });
    expect((await asUser.rpc("get_staff_dashboard")).data).toMatchObject({ ok: true });
    const audit = await db.query("select reason,actor_id from staff_ops_private.role_audit where user_id=$1", [member.id]);
    expect(audit.rows).toEqual([{ reason: change.target_reason, actor_id: operator.id }]);

    const update = { target_enabled: true, target_weekly_limit: 44, target_active_limit: 5, target_invites: 4 };
    expect((await asStaff.rpc("update_seller_program_settings", update)).data).toEqual({ ok: false, code: "FORBIDDEN" });
    expect((await asAdmin.rpc("update_seller_program_settings", update)).data).toEqual({
      ok: true, data: { enabled: true, weeklyLimit: 44, activeListingLimit: 5, invitesPerSeller: 4 },
    });
    expect((await asStaff.rpc("get_staff_dashboard")).data.data.weeklyQuota).toMatchObject({ total: 44, enabled: true });
  } finally {
    await db.query("update seller_access_private.settings set enabled=$1,weekly_limit=$2,active_limit=$3,invite_limit=$4",
      [previous.enabled, previous.weekly_limit, previous.active_limit, previous.invite_limit]);
    await db.end();
    await deleteUsers(admin, [operator.id, moderator.id, member.id]);
  }
});

test("concurrent demotions cannot remove the last administrator", async () => {
  test.skip(e2eEnv.target !== "local", "This test uses isolated staff roles");
  const admin = adminClient();
  const one = await createConfirmedUser(admin, "br27-concurrent-1");
  const two = await createConfirmedUser(admin, "br27-concurrent-2");
  const db = new pg.Client({ connectionString: e2eEnv.databaseUrl });
  await db.connect();
  try {
    const count = async () => (await db.query("select count(*)::int as total from public.profiles where role='admin'")).rows[0].total as number;
    const baseline = await count();
    await setRolePrivileged(one.id, "admin");
    await setRolePrivileged(two.id, "admin");
    const sessions = await Promise.all([one, two].map(async (account) => {
      const client = anonymousClient();
      expect((await client.auth.signInWithPassword({ email: account.email, password: account.password })).error).toBeNull();
      return { id: account.id, client };
    }));
    const changes = await Promise.all(sessions.map(({ id, client }) => client.rpc("set_user_role", {
      target_user: id, target_role: "staff", target_reason: "Democión concurrente de prueba",
    })));
    expect(changes.every(({ error }) => error === null)).toBe(true);
    expect(changes.filter(({ data }) => data.ok)).toHaveLength(baseline === 0 ? 1 : 2);
    if (baseline === 0) expect(changes.find(({ data }) => !data.ok)?.data.code).toBe("LAST_ADMIN");
    expect(await count()).toBe(Math.max(1, baseline));
  } finally {
    await db.end();
    await deleteUsers(admin, [one.id, two.id]);
  }
});
