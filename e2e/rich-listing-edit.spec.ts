import { expect, test } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

test("la ficha conserva datos ante una fila inválida y guarda todas las secciones válidas", async ({ page }) => {
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "rich-edit");
  const id = crypto.randomUUID();
  try {
    expect((await admin.from("listings").insert({ id, owner_id: owner.id, title: "Rich edit", status: "draft" })).error).toBeNull();
    expect((await admin.from("listing_equipment").insert({ listing_id: id, name: "Original" })).error).toBeNull();
    expect((await admin.from("listing_documentation").insert({ listing_id: id, keys_count: 2 })).error).toBeNull();
    await page.goto("/login");
    await page.getByLabel("Correo").fill(owner.email);
    await page.getByLabel("Contraseña").fill(owner.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page).toHaveURL(/\/cuenta$/);
    await page.goto(`/cuenta/anuncios/${id}/editar`);
    if (!await page.locator('textarea[name="equipment"]').isVisible()) await page.getByText("Equipment, modificaciones y flaws", { exact: true }).click();
    await page.locator('textarea[name="equipment"]').fill("Nuevo");
    await page.getByLabel("Número de llaves").fill("0");
    if (!await page.locator('textarea[name="services"]').isVisible()) await page.getByText("Ownership e historia de servicio", { exact: true }).click();
    await page.locator('textarea[name="services"]').fill("2026-01-01 | inválido | Servicio | yes");
    await page.getByRole("button", { name: "Guardar ficha enriquecida" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Los datos anteriores se conservaron" })).toBeVisible();
    expect((await admin.from("listing_equipment").select("name").eq("listing_id", id).single()).data?.name).toBe("Original");
    expect((await admin.from("listing_documentation").select("keys_count").eq("listing_id", id).single()).data?.keys_count).toBe(2);

    // A failed navigation restores persisted values; enter the corrected payload.
    if (!await page.locator('textarea[name="equipment"]').isVisible()) await page.getByText("Equipment, modificaciones y flaws", { exact: true }).click();
    await page.locator('textarea[name="equipment"]').fill("Nuevo");
    await page.getByLabel("Número de llaves").fill("0");
    if (!await page.locator('textarea[name="services"]').isVisible()) await page.getByText("Ownership e historia de servicio", { exact: true }).click();
    await page.locator('textarea[name="services"]').fill("2026-01-01 | 0 | Servicio | yes");
    await page.getByRole("button", { name: "Guardar ficha enriquecida" }).click();
    await expect(page.getByText("Ficha enriquecida guardada.", { exact: true })).toBeVisible();
    expect((await admin.from("listing_equipment").select("name").eq("listing_id", id).single()).data?.name).toBe("Nuevo");
    expect((await admin.from("listing_documentation").select("keys_count").eq("listing_id", id).single()).data?.keys_count).toBe(0);
    expect((await admin.from("listing_service_records").select("mileage_km,description").eq("listing_id", id).single()).data).toMatchObject({ mileage_km: 0, description: "Servicio" });
  } finally {
    await admin.from("listings").delete().eq("id", id);
    await deleteUsers(admin, [owner.id]);
  }
});
