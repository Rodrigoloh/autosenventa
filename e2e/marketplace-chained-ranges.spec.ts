import { expect, test } from "@playwright/test";
import { BUDGET_RANGES, ERA_RANGES, rangeBounds } from "../src/lib/marketplace-filters";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

test("shared chained ranges match catalog, live total and faceted counts", async ({ page }) => {
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "a2-contiguous-ranges");
  const q = "a2-range-" + crypto.randomUUID();
  const budget = "250k-500k..1m-2m";
  const era = "1980s..2000s";
  try {
    const rows = [
      { price_mxn: 249_999, year: 1980 },
      { price_mxn: 250_000, year: 1980 },
      { price_mxn: 500_000, year: 1990 },
      { price_mxn: 1_999_999, year: 2009 },
      { price_mxn: 2_000_000, year: 1999 },
      { price_mxn: 1_000_000, year: 2010 },
      { price_mxn: null, year: 1990 },
      { price_mxn: 1_000_000, year: null },
    ];
    const inserted = await admin.from("listings").insert(rows.map((row, index) => ({
      ...row, owner_id: owner.id, title: q + " " + index, status: "published", variant: q,
      body_style: "Convertible", published_at: new Date().toISOString(),
    }))).select("id,price_mxn");
    expect(inserted.error).toBeNull();
    const listings = inserted.data!;

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/autos?" + new URLSearchParams({ q, presupuesto: budget, epoca: era }));
    await expect(page.getByRole("main").getByText("3 autos", { exact: true })).toBeVisible();
    await expect(page.locator("[data-listing-id]")).toHaveCount(3);
    for (const price of [250_000, 500_000, 1_999_999]) {
      const listing = listings.find(({ price_mxn }) => price_mxn === price)!;
      await expect(page.locator(`[data-listing-id="${listing.id}"]`)).toBeVisible();
    }
    await page.getByRole("button", { name: /^Filtros/ }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByRole("button", { name: "Ver 3 autos" })).toBeVisible();
    await drawer.getByRole("slider", { name: "Precio: máximo" }).press("ArrowLeft");
    await drawer.getByRole("button", { name: "Ver 2 autos" }).click();
    await expect(page).toHaveURL(/presupuesto=250k-500k\.\.500k-1m/);
    await expect(page.locator("[data-listing-id]")).toHaveCount(2);

    const filters = { q, budget: rangeBounds(BUDGET_RANGES, budget), era: rangeBounds(ERA_RANGES, era) };
    const [total, facets] = await Promise.all([
      admin.rpc("get_marketplace_total", { filters }),
      admin.rpc("get_marketplace_facets", { filters, budgets: BUDGET_RANGES, eras: ERA_RANGES, styles: ["Convertible"] }),
    ]);
    expect(total).toMatchObject({ data: 3, error: null });
    expect(facets.error).toBeNull();
    expect(facets.data.style[0].count).toBe(3);
    expect(facets.data.budget.map((item: { count: number }) => item.count)).toEqual([1, 1, 1, 1, 1]);
    expect(facets.data.era.map((item: { count: number }) => item.count)).toEqual([0, 1, 1, 1, 1]);
  } finally {
    await admin.from("listings").delete().eq("owner_id", owner.id);
    await deleteUsers(admin, [owner.id]);
  }
});
