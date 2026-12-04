import { expect, test } from "@playwright/test";
import { adminClient, anonymousClient, createConfirmedUser, deleteUsers } from "./support";

test("saved state is private even after an authenticated catalog and detail visit", async ({ browser, page }) => {
  const admin = adminClient();
  const user = await createConfirmedUser(admin, "saved-state");
  const buyer = anonymousClient();
  const buyerContext = await browser.newContext();
  let id: string | undefined;

  try {
    const listing = await admin.from("listings").insert({
      owner_id: user.id, title: "Saved state privacy check", status: "published", published_at: new Date().toISOString(),
    }).select("id").single();
    expect(listing.error).toBeNull();
    const listingId: string = listing.data!.id;
    id = listingId;

    expect((await buyer.auth.signInWithPassword({ email: user.email, password: user.password })).error).toBeNull();
    const saved = await buyer.rpc("set_saved_listing", { target_listing_id: listingId, desired_saved: true });
    expect(saved.error).toBeNull();
    expect(saved.data).toBe("SAVED");
    const privateState = await buyer.rpc("get_saved_listing_state", { listing_ids: [listingId] });
    expect(privateState.error).toBeNull();
    expect(privateState.data).toEqual({ [listingId]: true });

    const authenticatedPage = await buyerContext.newPage();
    await authenticatedPage.goto("/login");
    await authenticatedPage.getByLabel("Correo").fill(user.email);
    await authenticatedPage.getByLabel("Contraseña").fill(user.password);
    await authenticatedPage.getByRole("button", { name: "Ingresar" }).click();
    await expect(authenticatedPage).toHaveURL(/\/cuenta$/);
    for (const path of ["/autos", `/autos/${listingId}`]) {
      expect((await authenticatedPage.goto(path))?.status()).toBe(200);
      expect((await page.goto(path))?.status()).toBe(200);
      expect(await page.content()).not.toMatch(/(?:isSaved|saved)(?:\\?")\s*:\s*true/i);
    }

    const anonState = await anonymousClient().rpc("get_saved_listing_state", { listing_ids: [listingId] });
    expect(anonState.error).toBeNull();
    expect(anonState.data).toEqual({ [listingId]: false });
  } finally {
    await buyerContext.close();
    if (id) await admin.from("listings").delete().eq("id", id);
    await deleteUsers(admin, [user.id]);
  }
});
