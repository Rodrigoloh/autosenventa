import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { heroLimit } from "../src/lib/home-picks";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

// Hero: cada slide es un auto distinto (máximo 5), rota sola cada 6 s, etiquetados primero
// («Auto de la semana» va al inicio), ninguno se repite en Destacados y solo la primera portada lleva prioridad.
test("inicio: el hero rota entre autos distintos, en orden, sin repetir en Destacados y con LCP en la primera", async ({ browser }) => {
  test.setTimeout(300_000);
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "home-hero");
  const model = (await admin.from("models").select("id,brand_id").eq("active", true).limit(1).single()).data!;
  const inserted = await admin.from("listings").insert(Array.from({ length: 6 }, (_, i) => ({
    owner_id: owner.id, status: "published", published_at: new Date(Date.now() - i * 60_000).toISOString(), is_featured: i < 2,
    year: 2001 + i, brand_id: model.brand_id, model_id: model.id, variant: `Hero ${i}`, price_mxn: 500000 + i, title: "ignorado",
  }))).select("id");
  expect(inserted.error).toBeNull();
  const ids = inserted.data!.map((row) => row.id);
  const image = Buffer.from((await readFile(join(process.cwd(), "e2e", "fixtures", "pixel.png.base64"), "utf8")).trim(), "base64");
  const paths: string[] = [];
  for (const listingId of ids) {
    const storagePath = `${listingId}/${randomUUID()}.png`;
    paths.push(storagePath);
    expect((await admin.storage.from("listing-media").upload(storagePath, image, { contentType: "image/png" })).error).toBeNull();
    expect((await admin.from("listing_media").insert({
      listing_id: listingId, storage_path: storagePath, media_type: "image", mime_type: "image/png", file_size_bytes: image.length,
      width: 1, height: 1, uploaded_by: owner.id, sort_order: 0, is_cover: true,
    })).error).toBeNull();
  }

  // Reparto: hero = mín(5, publicados con foto − 3), mínimo 1; el resto alimenta Destacados.
  const media = await admin.from("listing_media").select("listing_id,listings!inner(status,deletion_started_at)")
    .eq("listings.status", "published").is("listings.deletion_started_at", null).is("deletion_started_at", null);
  expect(media.error).toBeNull();
  const limit = heroLimit(new Set(media.data!.map((row) => row.listing_id)).size);
  expect(limit).toBeGreaterThanOrEqual(3);

  try {
    for (const [width, para, scope] of [[390, "movil", ".lg\\:hidden"], [1440, "escritorio", ".hidden.lg\\:block"]] as const) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      await page.goto("/");
      const hero = page.locator(`section[data-hero='${para}']`);
      await expect(hero).toBeVisible();
      const slides = hero.locator("[data-hero-slide]");
      const heroIds = await slides.evaluateAll((items) => items.map((item) => item.getAttribute("data-hero-slide")));
      expect(heroIds.length).toBeGreaterThanOrEqual(2);
      expect(heroIds.length).toBeLessThanOrEqual(limit);
      expect(new Set(heroIds).size).toBe(heroIds.length);

      // Orden: etiquetados (semana, luego destacados) antes que el relleno; «Auto de la semana» solo en el primero.
      const labels = await slides.evaluateAll((items) => items.map((item) => item.querySelector(".badge")?.textContent ?? ""));
      const lastLabeled = labels.findLastIndex(Boolean);
      expect(labels.slice(0, lastLabeled + 1).every(Boolean)).toBe(true);
      expect(labels.slice(1).includes("Auto de la semana")).toBe(false);
      // Cada slide abre su ficha, sin galería: una sola foto por auto.
      for (const [index, id] of heroIds.entries()) {
        const slide = slides.nth(index);
        await expect(slide.locator("a")).toHaveAttribute("href", `/autos/${id}`);
        expect(await slide.locator("img").count()).toBeLessThanOrEqual(1);
      }

      // LCP: solo la primera portada es eager con prioridad alta; las demás, diferidas.
      const first = slides.first().locator(`img[data-hero-portada='${para}']`);
      if (await first.count()) {
        await expect(first).toHaveAttribute("loading", "eager");
        await expect(first).toHaveAttribute("fetchpriority", "high");
      }
      for (const img of await slides.locator("img:not([data-hero-portada])").all()) await expect(img).toHaveAttribute("loading", "lazy");

      // Rota entre autos distintos: a los ~6 s el slide visible es otro auto.
      const current = page.locator(`section[data-hero='${para}'] [data-hero-slide]:not([aria-hidden='true'])`);
      await expect(current).toHaveAttribute("data-hero-slide", heroIds[0]!);
      await expect(current).toHaveAttribute("data-hero-slide", heroIds[1]!, { timeout: 12_000 });
      await page.screenshot({ path: `docs/design/capturas/hero/${width}-rotacion.png` });

      // Destacados no repite ninguno del hero.
      const destacados = page.locator(`main ${scope}`).getByRole("region", { name: "Destacados" });
      await expect(destacados).toBeVisible();
      {
        const featured = await destacados.locator("[data-listing-id]").evaluateAll((items) => items.map((item) => item.getAttribute("data-listing-id")));
        expect(featured.filter((id) => heroIds.includes(id))).toEqual([]);
        expect(featured.length).toBeGreaterThanOrEqual(3);
      }

      if (para === "escritorio") {
        // Flechas y pausa con el puntero encima.
        await hero.hover();
        await hero.getByRole("button", { name: "Siguiente auto" }).click();
        await expect(current).toHaveAttribute("data-hero-slide", heroIds[2] ?? heroIds[0]!);
        const held = await current.getAttribute("data-hero-slide");
        await page.waitForTimeout(7_000);
        await expect(current).toHaveAttribute("data-hero-slide", held!);
      } else {
        // Swipe en móvil: desplazar la pista cambia de auto y el indicador lo sigue.
        await hero.locator("ul").evaluate((list) => list.scrollTo({ left: list.clientWidth * 2 }));
        await expect(hero.getByRole("button", { name: `Ver auto 3 de ${heroIds.length}` })).toHaveAttribute("aria-current", "true");
      }
      await context.close();
    }

    // Movimiento reducido: no avanza solo.
    const context = await browser.newContext({ viewport: { width: 390, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/");
    const current = page.locator("section[data-hero='movil'] [data-hero-slide]:not([aria-hidden='true'])");
    const start = await current.getAttribute("data-hero-slide");
    await page.waitForTimeout(8_000);
    await expect(current).toHaveAttribute("data-hero-slide", start!);
    await context.close();
  } finally {
    await admin.storage.from("listing-media").remove(paths);
    await admin.from("listings").delete().in("id", ids);
    await deleteUsers(admin, [owner.id]);
  }
});
