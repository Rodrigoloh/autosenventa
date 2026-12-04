import { expect, test } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

test("catalog totals, cards and pagination follow the same budget and era filters", async ({ page }) => {
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "br17-catalog");
  const q = `Br17-${crypto.randomUUID()}`;
  try {
    const fixtures = await admin.from("listings").insert(
      Array.from({ length: 14 }, (_, index) => ({
        owner_id: owner.id, title: q, variant: q, status: index === 13 ? "paused" : "published",
        published_at: new Date().toISOString(), year: index === 0 ? 1979 : 1980,
        price_mxn: index === 0 ? 249_999 : 250_000,
      })),
    ).select("id,year,status");
    expect(fixtures.error).toBeNull();
    const params = new URLSearchParams({ q, orden: "price-asc" });

    await page.goto(`/autos?${params}`);
    await expect(page.getByText("13 autos publicados", { exact: true })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Paginación" })).toContainText("Página 1 de 2");
    await expect(page.locator("[data-listing-id]")).toHaveCount(12);

    await page.getByRole("link", { name: "Siguiente" }).click();
    await expect(page.getByRole("navigation", { name: "Paginación" })).toContainText("Página 2 de 2");
    await expect(page.locator("[data-listing-id]")).toHaveCount(1);
    const first = fixtures.data!.find((row) => row.year === 1979)!;

    params.set("presupuesto", "under-250k");
    params.set("epoca", "through-1979");
    await page.goto(`/autos?${params}`);
    await expect(page.getByText("1 auto publicado", { exact: true })).toBeVisible();
    await expect(page.locator(`[data-listing-id="${first.id}"]`)).toBeVisible();
    await expect(page.locator("[data-listing-id]")).toHaveCount(1);

    params.set("presupuesto", "250k-500k");
    await page.goto(`/autos?${params}`);
    await expect(page.getByText("0 autos publicados", { exact: true })).toBeVisible();
  } finally {
    await admin.from("listings").delete().eq("owner_id", owner.id);
    await deleteUsers(admin, [owner.id]);
  }
});
