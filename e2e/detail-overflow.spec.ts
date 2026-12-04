import { expect, test } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

test("una URL de 300 caracteres en la descripción no produce scroll horizontal a 390 px", async ({ page }) => {
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "detail-overflow");
  const taxonomy = await admin.from("models").select("id,brand_id,brands!inner(name)").eq("active", true).eq("brands.active", true).limit(1).single();
  expect(taxonomy.error).toBeNull();
  const model = taxonomy.data! as unknown as { id: number; brand_id: number };
  const url = `https://commons.wikimedia.org/wiki/File:${"a".repeat(300 - "https://commons.wikimedia.org/wiki/File:".length)}`;
  expect(url).toHaveLength(300);
  const inserted = await admin.from("listings").insert({
    owner_id: owner.id, status: "published", published_at: new Date().toISOString(), year: 1991, brand_id: model.brand_id, model_id: model.id,
    price_mxn: 450000, city: "CDMX", state_region: "Ciudad de México", title: "ignorado",
    owner_description: `Fotos de referencia: ${url} y más texto después.`, maintenance_history: `Bitácora: ${url}`,
  }).select("id").single();
  expect(inserted.error).toBeNull();

  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/autos/${inserted.data!.id}`);
    await expect(page.getByRole("link", { name: /commons\.wikimedia\.org/ }).first()).toBeVisible();
    const { scrollWidth, innerWidth } = await page.evaluate(() => ({ scrollWidth: document.scrollingElement!.scrollWidth, innerWidth: window.innerWidth }));
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
  } finally {
    await admin.from("listings").delete().eq("id", inserted.data!.id);
    await deleteUsers(admin, [owner.id]);
  }
});
