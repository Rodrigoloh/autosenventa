import { expect, test } from "@playwright/test";
import pg from "pg";
import { adminClient, anonymousClient, createConfirmedUser, deleteUsers, e2eEnv } from "./support";

test("public summaries use the last publication and the shared transmission filter", async ({ page }) => {
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "listing-public-summary");
  const database = new pg.Client({ connectionString: e2eEnv.databaseUrl });
  const phrase = `public-summary-${owner.id.slice(0, 8)}`;
  try {
    const created = await admin.from("listings").insert([
      { owner_id: owner.id, title: phrase, variant: phrase, status: "published", transmission: "Manual", engine: "2.0 L", published_at: "2026-01-01T00:00:00Z" },
      { owner_id: owner.id, title: phrase, variant: phrase, status: "published", transmission: "CVT", published_at: "2026-02-01T00:00:00Z" },
    ]).select("id");
    expect(created.error).toBeNull();
    const [manual, automatic] = created.data!;
    await database.connect();
    await database.query(
      "insert into public.listing_status_history(listing_id,from_status,to_status,actor_id,created_at) values($1,'paused','published',$2,'2026-03-01T00:00:00Z')",
      [manual.id, owner.id],
    );

    await page.goto(`/autos?q=${phrase}`);
    await expect(page.locator("[data-listing-id]").first()).toHaveAttribute("data-listing-id", manual.id);
    await page.goto(`/autos?q=${phrase}&transmision=automatica`);
    await expect(page.locator(`[data-listing-id="${automatic.id}"]`)).toBeVisible();
    await expect(page.locator(`[data-listing-id="${manual.id}"]`)).toHaveCount(0);
    await expect(page.getByRole("main").getByText("1 auto", { exact: true })).toBeVisible();

    const detail = await anonymousClient().rpc("get_public_listing", { target_listing_id: manual.id }).single();
    expect(detail.error).toBeNull();
    expect(detail.data).toMatchObject({ engine: "2.0 L", transmission: "Manual", updated_at: null });
    expect(new Date((detail.data as { published_at: string }).published_at).toISOString()).toBe("2026-03-01T00:00:00.000Z");
    const total = await admin.rpc("get_marketplace_total", { filters: { q: phrase, transmission: "automatica" } });
    expect(total.data).toBe(1);
  } finally {
    await database.end().catch(() => undefined);
    await admin.from("listings").delete().eq("owner_id", owner.id);
    await deleteUsers(admin, [owner.id]);
  }
});
