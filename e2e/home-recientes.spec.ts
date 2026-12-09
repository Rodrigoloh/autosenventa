import { expect, test, type Page } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

const CAPTURAS = "docs/design/capturas/inicio-recientes";
const cards = (page: Page) => page.locator("[data-recientes] ul > li[data-listing-id]");
const toSection = (page: Page, offset: number) => page.evaluate((delta) =>
  window.scrollTo(0, document.querySelector("[data-recientes]")!.getBoundingClientRect().top + scrollY + delta), offset);
const headerHeight = (page: Page) => page.locator("body > header").first().evaluate((node) => Math.round(node.getBoundingClientRect().height));

// 30 publicados (5 Pickup): 12 al inicio, 12 más con scroll, luego «No hay más autos».
test.describe("inicio: Recién publicados", () => {
  let cleanup: () => Promise<void>;
  let pickups: string[] = [];
  let sedans: string[] = [];
  test.beforeAll(async () => {
    const admin = adminClient();
    const owner = await createConfirmedUser(admin, "home-recientes");
    const model = (await admin.from("models").select("id,brand_id").eq("active", true).limit(1).single()).data!;
    const inserted = await admin.from("listings").insert(Array.from({ length: 30 }, (_, i) => ({
      owner_id: owner.id, status: "published", published_at: new Date(Date.now() - i * 60_000).toISOString(), is_featured: false,
      year: 1995, brand_id: model.brand_id, model_id: model.id, variant: `Reciente ${i}`, price_mxn: 1_500_000, title: "ignorado",
      body_style: i % 6 === 0 ? "Pickup" : "Sedán",
    }))).select("id,body_style");
    expect(inserted.error).toBeNull();
    pickups = inserted.data!.filter((row) => row.body_style === "Pickup").map((row) => row.id);
    sedans = inserted.data!.filter((row) => row.body_style === "Sedán").map((row) => row.id);
    cleanup = async () => {
      await admin.from("listings").delete().in("id", inserted.data!.map((row) => row.id));
      await deleteUsers(admin, [owner.id]);
    };
  });
  test.afterAll(async () => { await cleanup?.(); });

  test("móvil 390: botón Filtros con hoja, conteo en vivo y botón compacto en el header", async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto("/");
    const section = page.getByRole("region", { name: "Recién publicados" });
    await expect(cards(page)).toHaveCount(12);
    await expect(section.getByRole("toolbar")).toBeHidden();
    const base = await headerHeight(page);

    await toSection(page, -300);
    await expect(page.locator("[data-filtros-header]")).toHaveCount(0);
    await page.screenshot({ path: `${CAPTURAS}/390-reposo.png` });

    // Scroll infinito hasta el final, sin repetidos.
    await expect(async () => {
      await page.locator("[data-recientes] [aria-hidden='true'].h-px").scrollIntoViewIfNeeded();
      await expect(section.getByRole("status")).toHaveText("No hay más autos", { timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    const ids = await cards(page).evaluateAll((items) => items.map((item) => item.getAttribute("data-listing-id")));
    expect(ids.length).toBeGreaterThanOrEqual(30);
    expect(new Set(ids).size).toBe(ids.length);

    // Al hacer scroll: botón compacto junto al buscador, sin segunda fila.
    await toSection(page, 600);
    const compact = page.locator("body > header [data-header-filtros-compacto]").getByRole("button", { name: "Filtros" });
    await expect(compact).toBeVisible();
    await expect.poll(() => headerHeight(page)).toBe(base);
    await page.screenshot({ path: `${CAPTURAS}/390-header-compacto.png` });

    // Hoja: los 4 filtros juntos; «Ver N autos» cuenta en vivo.
    await compact.click();
    const sheet = page.getByRole("dialog", { name: "Filtros" });
    await expect(sheet.getByText("Época")).toBeVisible();
    await expect(sheet.getByText("Precio", { exact: true })).toBeVisible();
    await expect(sheet.getByRole("group", { name: "Estilo" })).toBeVisible();
    await expect(sheet.getByRole("group", { name: "Ubicación" })).toBeVisible();
    await sheet.getByRole("button", { name: "Pickup" }).click();
    const verAutos = sheet.getByRole("button", { name: /^Ver \d+ autos?$/ });
    await expect(verAutos).toHaveText(new RegExp(`^Ver ${pickups.length} autos$`));
    await verAutos.click();
    await expect(section.getByRole("status")).toHaveText("No hay más autos");
    const filtered = await cards(page).evaluateAll((items) => items.map((item) => item.getAttribute("data-listing-id")));
    expect(pickups.every((id) => filtered.includes(id))).toBe(true);
    expect(filtered.some((id) => sedans.includes(id!))).toBe(false);
    await expect(section.getByRole("link", { name: "Ver todo en Explorar" })).toHaveAttribute("href", "/autos?estilo=Pickup");

    // «Filtros · 1» en la sección; hoja abierta con el filtro activo.
    await toSection(page, -300);
    const full = section.getByRole("button", { name: "Filtros, 1 activos" });
    await expect(full).toHaveText("Filtros · 1");
    await full.click();
    await expect(sheet.getByRole("button", { name: "Pickup" })).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${CAPTURAS}/390-hoja-filtros-activos.png` });
    await sheet.getByRole("button", { name: "Limpiar" }).click();
    await sheet.getByRole("button", { name: /^Ver \d+ autos?$/ }).click();
    await expect(cards(page)).toHaveCount(12);

    // Al salir de la sección, el botón compacto se va.
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator("[data-filtros-header]")).toHaveCount(0);
  });

  for (const width of [1280, 1440]) {
    test(`escritorio ${width}: valores largos recortados a 180 px con title y valor completo en el panel`, async ({ page }) => {
      test.setTimeout(240_000);
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      const section = page.getByRole("region", { name: "Recién publicados" });
      await expect(cards(page)).toHaveCount(12);
      await toSection(page, -300);

      // Ciudad: San Pedro Garza García, radio 50 km (BR-23).
      await section.getByRole("button", { name: "Ciudad" }).click();
      const ciudad = page.getByRole("dialog", { name: "Ciudad" });
      await ciudad.getByRole("combobox", { name: "Municipio" }).fill("San Pedro Garza");
      await ciudad.getByRole("option", { name: /San Pedro Garza García/ }).first().click();
      await ciudad.getByRole("button", { name: "Aplicar" }).click();

      // Precio: tramo $1–2 millones con el teclado del slider.
      await section.getByRole("button", { name: "Precio" }).click();
      const precio = page.getByRole("dialog", { name: "Precio" });
      await precio.getByRole("slider", { name: "Precio: mínimo" }).focus();
      for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
      await precio.getByRole("slider", { name: "Precio: máximo" }).focus();
      await page.keyboard.press("ArrowLeft");
      await precio.getByRole("button", { name: "Aplicar" }).click();

      for (const [name, value] of [["Ciudad", "San Pedro Garza García · 50 km"], ["Precio", "$1,000,000–$2,000,000"]] as const) {
        const pill = section.getByRole("button", { name: `${name}: ${value}` });
        await expect(pill).toHaveAttribute("title", value);
        const box = await pill.locator("span.truncate").evaluate((node) => ({ width: node.getBoundingClientRect().width, scroll: node.scrollWidth, client: node.clientWidth }));
        expect(box.width).toBeLessThanOrEqual(180);
        if (name === "Ciudad") expect(box.scroll).toBeGreaterThan(box.client); // Recortado con «…».
      }
      await page.screenshot({ path: `${CAPTURAS}/${width}-valores-largos.png` });

      // El panel muestra el valor completo.
      await section.getByRole("button", { name: "Ciudad: San Pedro Garza García · 50 km" }).click();
      await expect(page.getByRole("dialog", { name: "Ciudad" }).getByText("San Pedro Garza García · 50 km")).toBeVisible();
      await page.keyboard.press("Escape");

      // Acople al header de escritorio: misma altura, a la derecha del buscador.
      const base = await headerHeight(page);
      await toSection(page, 400);
      await expect(page.locator("body > header [data-filtros-header][data-visible] [role='toolbar']")).toBeVisible();
      await expect.poll(() => headerHeight(page)).toBe(base);
      await page.screenshot({ path: `${CAPTURAS}/${width}-header-filtros.png` });

      await page.getByRole("button", { name: "Limpiar" }).click();
      await expect(cards(page)).toHaveCount(12);
    });
  }
});
