import { expect, test } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

// Ningún anuncio llega al puntaje editorial (sin fotos ni detalles): Destacados no desaparece,
// se completa con publicados sin repetir el hero y sin badge «Destacado».
test("inicio: Destacados con relleno, numeración 01–04 y una sola portada precargada por vista", async ({ page }) => {
  test.setTimeout(300_000);
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "home-destacados");
  const model = (await admin.from("models").select("id,brand_id").eq("active", true).limit(1).single()).data!;
  const rows = Array.from({ length: 4 }, (_, i) => ({
    owner_id: owner.id, status: "published", published_at: new Date(Date.now() - i * 60_000).toISOString(), is_featured: false,
    year: 2000 + i, brand_id: model.brand_id, model_id: model.id, variant: `Relleno ${i}`, price_mxn: 300000 + i, title: "ignorado",
  }));
  const inserted = await admin.from("listings").insert(rows).select("id");
  expect(inserted.error).toBeNull();

  try {
    for (const [width, region, scope] of [[1440, "Destacados", ".hidden.lg\\:block"], [390, "Destacados", ".lg\\:hidden"]] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      const view = page.locator(`main ${scope}`);
      const destacados = view.getByRole("region", { name: region });
      await expect(destacados).toBeVisible();
      const ids = await destacados.locator("[data-listing-id]").evaluateAll((items) => items.map((item) => item.getAttribute("data-listing-id")));
      expect(ids.length).toBeGreaterThanOrEqual(3);
      expect(new Set(ids).size).toBe(ids.length);
      // El del hero no se repite.
      const heroHref = await view.locator("[data-nivel='semana'] a[href^='/autos/']").first().getAttribute("href");
      if (heroHref) expect(ids).not.toContain(heroHref.replace("/autos/", ""));
      await expect(destacados.getByText("Destacado", { exact: true })).toHaveCount(0);
      await expect(destacados.getByText("02 · Selección")).toBeVisible();
      await page.screenshot({ path: `docs/design/capturas/destacados/${width}-inicio.png`, fullPage: true });
    }
    await expect(page.locator("main .hidden.lg\\:block").getByText("04 · Recién publicados")).toHaveCount(1);
    const preloads = await page.locator("link[rel='preload'][as='image']").evaluateAll((links) => links.map((link) => link.getAttribute("media")));
    expect(preloads.every((media) => media === "(min-width: 64rem)" || media === "(max-width: 63.99rem)")).toBe(true);
    expect(preloads.length).toBeLessThanOrEqual(2);
  } finally {
    await admin.from("listings").delete().in("id", inserted.data!.map((row) => row.id));
    await deleteUsers(admin, [owner.id]);
  }
});
