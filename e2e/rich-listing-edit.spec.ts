import { expect, test } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

test("el asistente guarda equipamiento, servicios y documentos sin perder lo anterior", async ({ page }) => {
  test.setTimeout(240_000);
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "rich-edit");
  const id = crypto.randomUUID();
  const saved = () => expect(page.getByText(/Guardado hace/).first()).toBeVisible({ timeout: 30_000 });
  try {
    expect((await admin.from("listings").insert({ id, owner_id: owner.id, title: "Rich edit", status: "draft" })).error).toBeNull();
    expect((await admin.from("listing_equipment").insert({ listing_id: id, name: "Original" })).error).toBeNull();
    expect((await admin.from("listing_documentation").insert({ listing_id: id, keys_count: 2 })).error).toBeNull();
    await page.goto("/login");
    await page.getByLabel("Correo").fill(owner.email);
    await page.getByLabel("Contraseña").fill(owner.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page).toHaveURL(/\/cuenta$/);

    await page.goto(`/cuenta/anuncios/${id}/editar?paso=5`);
    await expect(page.getByRole("button", { name: "Quitar Original" })).toBeVisible();
    await page.getByRole("textbox", { name: /^Equipamiento/ }).fill("Nuevo");
    await page.getByRole("textbox", { name: /^Equipamiento/ }).press("Enter");
    await saved();
    await expect.poll(async () => (await admin.from("listing_equipment").select("name").eq("listing_id", id).order("name")).data?.map((row) => row.name), { timeout: 30_000 })
      .toEqual(["Nuevo", "Original"]);

    await page.goto(`/cuenta/anuncios/${id}/editar?paso=4`);
    await page.getByRole("button", { name: "Agregar servicio" }).click();
    const sheet = page.getByRole("dialog", { name: "Agregar servicio" });
    await sheet.getByLabel(/^Qué se le hizo/).fill("Servicio");
    await sheet.getByLabel(/^Kilometraje en ese momento/).fill("0");
    await sheet.getByRole("button", { name: "Guardar servicio" }).click();
    await expect(sheet).toHaveCount(0, { timeout: 60_000 });
    await expect.poll(async () => (await admin.from("listing_service_records").select("mileage_km,description").eq("listing_id", id).maybeSingle()).data, { timeout: 30_000 })
      .toMatchObject({ mileage_km: 0, description: "Servicio" });

    await page.goto(`/cuenta/anuncios/${id}/editar?paso=6`);
    await page.getByRole("radio", { name: "3 o más" }).click();
    await saved();
    await expect.poll(async () => (await admin.from("listing_documentation").select("keys_count").eq("listing_id", id).single()).data?.keys_count, { timeout: 30_000 }).toBe(3);
    expect((await admin.from("listing_equipment").select("name").eq("listing_id", id)).data).toHaveLength(2);
    expect((await admin.from("listing_service_records").select("id").eq("listing_id", id)).data).toHaveLength(1);
  } finally {
    await admin.from("listings").delete().eq("id", id);
    await deleteUsers(admin, [owner.id]);
  }
});
