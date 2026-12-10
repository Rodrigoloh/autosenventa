import { expect, test, type Page } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers, setRolePrivileged } from "./support";

async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(/\/cuenta$/);
}

// BR-35: el folio se asigna al primer envío a revisión y se ve en la ficha pública, Mis anuncios y staff;
// buscar «DRVN-1042» o «1042» lleva al anuncio.
test("folio: visible en ficha, Mis anuncios y staff; la búsqueda por folio lleva al anuncio", async ({ browser }) => {
  test.setTimeout(240_000);
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "folio-owner");
  const staff = await createConfirmedUser(admin, "folio-staff");
  await setRolePrivileged(staff.id, "staff");
  const model = (await admin.from("models").select("id,brand_id").eq("active", true).limit(1).single()).data!;
  const created = await admin.from("listings").insert({
    owner_id: owner.id, status: "draft", year: 1987, brand_id: model.brand_id, model_id: model.id, variant: "Folio E2E",
    price_mxn: 380000, title: "ignorado", municipality_id: "22014",
  }).select("id,folio").single();
  expect(created.error).toBeNull();
  const listingId = created.data!.id;
  expect(created.data!.folio).toBeNull(); // Borrador nunca enviado: sin folio.

  try {
    expect((await admin.from("listings").update({ status: "submitted" }).eq("id", listingId)).error).toBeNull();
    const folio = (await admin.from("listings").select("folio").eq("id", listingId).single()).data!.folio as string;
    expect(folio).toMatch(/^DRVN-\d{4,}$/);
    const digits = folio.replace("DRVN-", "");

    // Staff: en la cola y buscando por folio completo y por dígitos.
    const staffPage = await (await browser.newContext()).newPage();
    await login(staffPage, staff.email, staff.password);
    for (const q of [folio, digits]) {
      await staffPage.goto(`/staff/anuncios?view=all&q=${encodeURIComponent(q)}`);
      const card = staffPage.getByRole("listitem").filter({ hasText: folio }).first();
      await expect(card).toBeVisible();
    }
    await staffPage.goto(`/staff/anuncios/${listingId}`);
    await expect(staffPage.getByText(folio, { exact: true })).toBeVisible();

    // Publicado: Mis anuncios y ficha pública conservan el folio.
    expect((await admin.from("listings").update({ status: "published", published_at: new Date().toISOString() }).eq("id", listingId)).error).toBeNull();
    expect((await admin.from("listings").select("folio").eq("id", listingId).single()).data!.folio).toBe(folio);
    const ownerPage = await (await browser.newContext()).newPage();
    await login(ownerPage, owner.email, owner.password);
    await ownerPage.goto("/cuenta/anuncios");
    await expect(ownerPage.getByText(folio, { exact: true })).toBeVisible();

    const visitor = await (await browser.newContext()).newPage();
    await visitor.goto(`/autos/${listingId}`);
    await expect(visitor.getByText(folio, { exact: true })).toBeVisible();

    // Búsqueda pública: folio completo, en minúsculas y solo dígitos llevan a la ficha.
    for (const q of [folio, folio.toLowerCase(), digits]) {
      await visitor.goto(`/autos?q=${encodeURIComponent(q)}`);
      await expect(visitor).toHaveURL(new RegExp(`/autos/${listingId}$`));
    }
    // Desde el buscador del header.
    await visitor.goto("/");
    const box = visitor.locator("form[role='search'] input[name='q']:visible").first();
    await box.fill(folio);
    await box.press("Enter");
    await expect(visitor).toHaveURL(new RegExp(`/autos/${listingId}$`), { timeout: 15_000 });
  } finally {
    await admin.from("listings").delete().eq("id", listingId);
    await deleteUsers(admin, [owner.id, staff.id]);
  }
});
