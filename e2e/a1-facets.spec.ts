import { expect, test } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

test("mobile home facets link to the same live catalog counts", async ({ page }) => {
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "a1-facets");
  try {
    const inserted = await admin.from("listings").insert([
      { owner_id: owner.id, title: "A1 included", status: "published", body_style: "Convertible", year: 1980, price_mxn: 250_000, published_at: new Date().toISOString() },
      { owner_id: owner.id, title: "A1 excluded", status: "published", body_style: "Sedán", year: 1979, price_mxn: 249_999, published_at: new Date().toISOString() },
    ]).select("id,year");
    expect(inserted.error).toBeNull();
    const included = inserted.data!.find((listing) => listing.year === 1980)!;
    const excluded = inserted.data!.find((listing) => listing.year === 1979)!;

    await page.setViewportSize({ width: 390, height: 844 });
    for (const { tab, parameter, value } of [
      { tab: "Estilo", parameter: "estilo", value: "Convertible" },
      { tab: "Presupuesto", parameter: "presupuesto", value: "250k-500k" },
      { tab: "Época", parameter: "epoca", value: "1980s" },
    ]) {
      await page.goto("/");
      await page.getByRole("tab", { name: tab, exact: true }).click();
      const href = "/autos?" + new URLSearchParams({ [parameter]: value });
      const row = page.getByRole("tabpanel").locator(`a[href="${href}"]`);
      await expect(row).toBeVisible();
      const count = Number((await row.locator(".etiqueta").innerText()).match(/\d+/)?.[0]);
      expect(count).toBeGreaterThan(0);
      await row.click();
      await expect(page).toHaveURL(href);
      await expect(page.getByRole("main").getByText(`${count} ${count === 1 ? "auto publicado" : "autos publicados"}`, { exact: true })).toBeVisible();
      await expect(page.locator(`[data-listing-id="${included.id}"]`)).toBeVisible();
      await expect(page.locator(`[data-listing-id="${excluded.id}"]`)).toHaveCount(0);
    }
  } finally {
    await admin.from("listings").delete().eq("owner_id", owner.id);
    await deleteUsers(admin, [owner.id]);
  }
});
