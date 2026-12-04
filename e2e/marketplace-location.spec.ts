import { expect, test } from "@playwright/test";
import { adminClient, anonymousClient, createConfirmedUser, deleteUsers } from "./support";

test("municipal search and the catalog share a privacy-preserving radius", async ({ page }) => {
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "municipality-search");
  const title = `DRVNGeo${owner.id.slice(0, 8)}`;
  const ids: string[] = [];
  try {
    const search = await anonymousClient().rpc("search_marketplace_municipalities", { query: "queretaro" });
    expect(search.error).toBeNull();
    expect(search.data).toContainEqual({ id: "22014", name: "Querétaro", state: "Querétaro" });
    const inserted = await admin.from("listings").insert([
      { owner_id: owner.id, title: title + " local", variant: title + " local", status: "published", municipality_id: "22014", transmission: "Manual" },
      { owner_id: owner.id, title: title + " far", variant: title + " far", status: "published", municipality_id: "02004", transmission: "CVT" },
    ]).select("id");
    expect(inserted.error).toBeNull();
    ids.push(...(inserted.data ?? []).map(({ id }) => id));

    await page.goto(`/autos?q=${title}&municipio=22014&radio=25`);
    await expect(page.locator(`[data-listing-id="${ids[0]}"]`)).toBeVisible();
    await expect(page.locator(`[data-listing-id="${ids[1]}"]`)).toHaveCount(0);

    const filters = { q: title.toLowerCase(), location: { municipalityId: "22014", radiusKm: 25 } };
    const catalog = await admin.rpc("get_marketplace_catalog", { filters, sort_order: "newest", requested_page: 1, page_size: 12 });
    expect(catalog.data).toMatchObject({ total: 1, distanceKm: { [ids[0]]: 0 } });
    expect(JSON.stringify(catalog.data)).not.toMatch(/"lat"|"lng"|"center"/);
    expect((await admin.rpc("get_marketplace_total", { filters })).data).toBe(1);
    await page.goto("/autos?q=" + title + "&municipio=22014&radio=25&transmision=automatica");
    await expect(page.locator("[data-listing-id]")).toHaveCount(0);
    expect((await admin.rpc("get_marketplace_total", { filters: { ...filters, transmission: "automatica" } })).data).toBe(0);
  } finally {
    if (ids.length) expect((await admin.from("listings").delete().in("id", ids)).error).toBeNull();
    await deleteUsers(admin, [owner.id]);
  }
});
