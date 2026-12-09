import { expect, test, type Page } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

// 30 publicados: 12 al inicio, 12 más al hacer scroll, luego el resto y «No hay más autos».
// 5 son Pickup: el filtro Tipo reinicia la lista y «Ver todo en Explorar» lleva el mismo filtro.
test("inicio: Recién publicados con scroll infinito, filtros y fila sticky", async ({ page }) => {
  test.setTimeout(300_000);
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "home-recientes");
  const model = (await admin.from("models").select("id,brand_id").eq("active", true).limit(1).single()).data!;
  const inserted = await admin.from("listings").insert(Array.from({ length: 30 }, (_, i) => ({
    owner_id: owner.id, status: "published", published_at: new Date(Date.now() - i * 60_000).toISOString(), is_featured: false,
    year: 1995, brand_id: model.brand_id, model_id: model.id, variant: `Reciente ${i}`, price_mxn: 400000, title: "ignorado",
    body_style: i % 6 === 0 ? "Pickup" : "Sedán",
  }))).select("id,body_style");
  expect(inserted.error).toBeNull();
  const pickups = inserted.data!.filter((row) => row.body_style === "Pickup").map((row) => row.id);

  const cards = (target: Page) => target.locator("[data-recientes] ul > li[data-listing-id]");
  try {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      const section = page.getByRole("region", { name: "Recién publicados" });
      await expect(cards(page)).toHaveCount(12);

      // Sticky: la fila queda justo debajo del header al recorrer la sección.
      await cards(page).nth(6).scrollIntoViewIfNeeded();
      await page.mouse.wheel(0, 300);
      const headerBottom = await page.locator("body > header").first().evaluate((node) => node.getBoundingClientRect().bottom);
      await expect.poll(async () => Math.round(await page.locator("[data-filtros-recientes]").evaluate((node) => node.getBoundingClientRect().top)))
        .toBe(Math.round(headerBottom));
      if (width === 390) await page.screenshot({ path: "docs/design/capturas/inicio-recientes/390-sticky.png" });

      // Scroll infinito hasta el final.
      for (const expected of [24]) {
        await page.locator("[data-recientes] [aria-hidden='true'].h-px").scrollIntoViewIfNeeded();
        await expect(cards(page)).toHaveCount(expected);
      }
      await expect(async () => {
        await page.locator("[data-recientes] [aria-hidden='true'].h-px").scrollIntoViewIfNeeded();
        await expect(section.getByRole("status")).toHaveText("No hay más autos", { timeout: 2_000 });
      }).toPass({ timeout: 30_000 });
      expect(await cards(page).count()).toBeGreaterThanOrEqual(30);
      const ids = await cards(page).evaluateAll((items) => items.map((item) => item.getAttribute("data-listing-id")));
      expect(new Set(ids).size).toBe(ids.length);
      await expect(section.getByRole("button", { name: "Cargar más" })).toHaveCount(0);

      // Tipo: Pickup (hoja en móvil, popover en escritorio).
      await section.getByRole("button", { name: "Tipo" }).click();
      const panel = width === 390 ? page.getByRole("dialog", { name: "Tipo" }) : page.getByRole("dialog");
      await panel.getByRole("button", { name: "Pickup" }).click();
      await panel.getByRole("button", { name: "Aplicar" }).click();
      await expect(section.getByRole("button", { name: "Quitar Pickup" })).toBeVisible();
      await expect(section.getByRole("status")).toHaveText("No hay más autos");
      const filtered = await cards(page).evaluateAll((items) => items.map((item) => item.getAttribute("data-listing-id")));
      expect(pickups.every((id) => filtered.includes(id))).toBe(true);
      expect(filtered.some((id) => inserted.data!.some((row) => row.id === id && row.body_style === "Sedán"))).toBe(false);
      await expect(section.getByRole("link", { name: "Ver todo en Explorar" })).toHaveAttribute("href", "/autos?estilo=Pickup");
      if (width === 1440) await page.screenshot({ path: "docs/design/capturas/inicio-recientes/1440-filtro.png" });

      // Limpiar: vuelve a 12.
      await section.getByRole("button", { name: "Limpiar" }).click();
      await expect(cards(page)).toHaveCount(12);
      await expect(section.getByRole("link", { name: "Ver todo en Explorar" })).toHaveAttribute("href", "/autos");
    }
  } finally {
    await admin.from("listings").delete().in("id", inserted.data!.map((row) => row.id));
    await deleteUsers(admin, [owner.id]);
  }
});
