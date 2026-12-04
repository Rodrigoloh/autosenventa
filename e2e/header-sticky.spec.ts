import { expect, test } from "@playwright/test";

test("a 1440 px el header sigue visible en top 0 tras 3000 px de scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  // Garantiza que haya 3000 px de recorrido aunque el catálogo tenga pocos anuncios.
  await page.evaluate(() => { document.body.style.minHeight = `${innerHeight + 4000}px`; });
  await page.evaluate(() => window.scrollTo(0, 3000));
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThanOrEqual(3000);
  const header = page.locator("body > header").first();
  await expect(header).toBeVisible();
  const box = await header.boundingBox();
  expect(box?.y).toBe(0);
  expect(box!.height).toBeGreaterThan(0);
});
