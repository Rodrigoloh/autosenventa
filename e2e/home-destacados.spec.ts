import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

// Ningún anuncio llega al puntaje editorial (sin fotos ni detalles): Destacados no desaparece,
// se completa con publicados sin repetir el hero y sin badge «Destacado».
test("inicio: Destacados con relleno, numeración 01–04 sin repetir el hero", async ({ page }) => {
  test.setTimeout(300_000);
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "home-destacados");
  const model = (await admin.from("models").select("id,brand_id").eq("active", true).limit(1).single()).data!;
  // 9 publicados: el hero toma hasta 5 y no se repiten, así que Destacados conserva al menos 4 para el relleno.
  const rows = Array.from({ length: 9 }, (_, i) => ({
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
    await expect(page.getByText("04 · Recién publicados")).toHaveCount(1);
  } finally {
    await admin.from("listings").delete().in("id", inserted.data!.map((row) => row.id));
    await deleteUsers(admin, [owner.id]);
  }
});

// La portada del hero es el LCP: eager y prioridad alta, y en cada ancho solo se descarga la versión visible
// (la otra resuelve a un GIF en línea por <source media>).
test("inicio: la portada del hero carga con prioridad y una sola vez por ancho", async ({ browser }) => {
  test.setTimeout(300_000);
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "home-hero-lcp");
  const model = (await admin.from("models").select("id,brand_id").eq("active", true).limit(1).single()).data!;
  const created = await admin.from("listings").insert({
    owner_id: owner.id, status: "published", published_at: new Date().toISOString(), is_featured: true,
    year: 1999, brand_id: model.brand_id, model_id: model.id, variant: "Portada LCP", price_mxn: 450000, title: "ignorado",
  }).select("id").single();
  expect(created.error).toBeNull();
  const listingId = created.data!.id;
  const image = Buffer.from((await readFile(join(process.cwd(), "e2e", "fixtures", "pixel.png.base64"), "utf8")).trim(), "base64");
  const storagePath = `${listingId}/${randomUUID()}.png`;
  expect((await admin.storage.from("listing-media").upload(storagePath, image, { contentType: "image/png" })).error).toBeNull();
  expect((await admin.from("listing_media").insert({
    listing_id: listingId, storage_path: storagePath, media_type: "image", mime_type: "image/png", file_size_bytes: image.length,
    width: 1, height: 1, uploaded_by: owner.id, sort_order: 0, is_cover: true,
  })).error).toBeNull();

  try {
    for (const [width, visible, oculta] of [[1440, "escritorio", "movil"], [390, "movil", "escritorio"]] as const) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      const descargas: string[] = [];
      page.on("request", (request) => { if (request.resourceType() === "image") descargas.push(request.url()); });
      await page.goto("/");
      const portada = page.locator(`img[data-hero-portada='${visible}']`);
      await expect(portada).toHaveAttribute("loading", "eager");
      await expect(portada).toHaveAttribute("fetchpriority", "high");
      await expect.poll(() => portada.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
      const real = await portada.evaluate((img: HTMLImageElement) => img.currentSrc);
      expect(real).not.toMatch(/^data:/);
      // La portada del otro ancho no pide su foto.
      const otra = page.locator(`img[data-hero-portada='${oculta}']`);
      if (await otra.count()) expect(await otra.evaluate((img: HTMLImageElement) => img.currentSrc)).toMatch(/^data:/);
      expect(descargas.filter((url) => url === real)).toHaveLength(1);
      await context.close();
    }
  } finally {
    await admin.storage.from("listing-media").remove([storagePath]);
    await admin.from("listings").delete().eq("id", listingId);
    await deleteUsers(admin, [owner.id]);
  }
});