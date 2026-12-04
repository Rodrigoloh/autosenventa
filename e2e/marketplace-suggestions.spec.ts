import { expect, test } from "@playwright/test";
import type { Suggestion } from "../src/lib/marketplace-filters";
import { adminClient, anonymousClient, createConfirmedUser, deleteUsers } from "./support";

test("suggestions expose only available taxonomy and lead to the public catalog", async ({ page }) => {
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "br18-suggestions");
  const token = crypto.randomUUID().slice(0, 8);
  const brandLabel = `Éco-${token}`;
  const modelLabel = `Éco-${token} Coupé`;
  let brandId: number | undefined;
  try {
    const brand = await admin.from("brands").insert({ name: brandLabel, slug: `br18-${token}` }).select("id").single();
    expect(brand.error).toBeNull();
    brandId = brand.data!.id;
    const model = await admin.from("models").insert({ brand_id: brandId, name: modelLabel, slug: "coupe" }).select("id").single();
    expect(model.error).toBeNull();
    const listing = await admin.from("listings").insert({
      owner_id: owner.id, title: modelLabel, brand_id: brandId, model_id: model.data!.id, year: 2000,
      status: "published", published_at: new Date().toISOString(),
    }).select("id").single();
    expect(listing.error).toBeNull();

    const query = `ECO-${token.toUpperCase()}`;
    const rpc = await admin.rpc("get_marketplace_suggestions", { query });
    expect(rpc.error).toBeNull();
    const rows = rpc.data as Suggestion[];
    expect(rows).toEqual([
      { kind: "brand", id: String(brandId), label: brandLabel },
      { kind: "model", id: String(model.data!.id), label: modelLabel, brand: { id: String(brandId), label: brandLabel } },
    ]);
    const denied = await anonymousClient().rpc("get_marketplace_suggestions", { query });
    expect(denied.error).not.toBeNull();

    const filters = new URLSearchParams({ marca: brandLabel, modelo: modelLabel });
    await page.goto(`/autos?${filters}`);
    await expect(page.locator(`[data-listing-id="${listing.data!.id}"]`)).toBeVisible();
    await expect(page.getByText("1 auto publicado", { exact: true })).toBeVisible();
    expect((await admin.from("listings").delete().eq("id", listing.data!.id)).error).toBeNull();
    const withdrawn = await admin.rpc("get_marketplace_suggestions", { query });
    expect(withdrawn.error).toBeNull();
    expect(withdrawn.data).toEqual([]);
  } finally {
    await admin.from("listings").delete().eq("owner_id", owner.id);
    if (brandId !== undefined) await admin.from("brands").delete().eq("id", brandId);
    await deleteUsers(admin, [owner.id]);
  }
});
