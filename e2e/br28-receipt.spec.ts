import { expect, test, type Page } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(/\/cuenta$/);
}

test("el comprobante privado se sube desde el servicio y permanece al editarlo", async ({ page, playwright }) => {
  test.setTimeout(240_000);
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "receipt-owner");
  const id = crypto.randomUUID();
  let serviceId: string | undefined;
  try {
    expect((await admin.from("listings").insert({ id, owner_id: owner.id, title: "Comprobante", status: "draft" })).error).toBeNull();
    const service = await admin.from("listing_service_records").insert({ listing_id: id, description: "Servicio inicial", service_date: "2025-01-01" }).select("id").single();
    expect(service.error).toBeNull();
    serviceId = service.data!.id;
    const href = `/api/account/service-receipt/${serviceId}`;

    await login(page, owner.email, owner.password);
    await page.goto(`/cuenta/anuncios/${id}/editar?paso=4`);
    const services = page.getByRole("list", { name: "Servicios agregados" });
    await expect(services).toContainText("Servicio inicial");
    await services.getByRole("button", { name: "Editar" }).click();
    const sheet = page.getByRole("dialog", { name: "Editar servicio" });
    await sheet.getByRole("radio", { name: "Sí, lo subo" }).click();
    await sheet.locator('input[type="file"]').setInputFiles({ name: "comprobante.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
    await sheet.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(sheet).toHaveCount(0, { timeout: 60_000 });
    await expect(services.getByRole("link", { name: "Comprobante adjunto" })).toHaveAttribute("href", href);
    await expect.poll(async () => (await page.request.get(href)).status(), { timeout: 30_000 }).toBe(200);
    const anonymous = await playwright.request.newContext({ baseURL: new URL(page.url()).origin });
    try { expect((await anonymous.get(href)).status()).toBe(404); } finally { await anonymous.dispose(); }

    // Editar el servicio conserva su id y el comprobante.
    await services.getByRole("button", { name: "Editar" }).click();
    await page.getByRole("dialog", { name: "Editar servicio" }).getByLabel("Detalle").fill("Servicio actualizado");
    await page.getByRole("dialog", { name: "Editar servicio" }).getByRole("button", { name: "Guardar", exact: true }).click();
    await expect.poll(async () => (await admin.from("listing_service_records").select("description").eq("id", serviceId!).maybeSingle()).data?.description, { timeout: 30_000 }).toBe("Servicio actualizado");
    expect((await page.request.get(href)).status()).toBe(200);
    await page.reload();
    await expect(services.getByRole("link", { name: "Comprobante adjunto" })).toBeVisible();

    // Quitar el servicio borra también el comprobante.
    await services.getByRole("button", { name: "Quitar" }).click();
    await expect(services.getByRole("listitem")).toHaveCount(0);
    await expect.poll(async () => (await page.request.get(href)).status(), { timeout: 30_000 }).toBe(404);
  } finally {
    if (serviceId) {
      const { data } = await admin.from("listing_service_receipts").select("storage_path").eq("service_id", serviceId).maybeSingle();
      if (data) {
        await admin.from("listing_service_receipts").delete().eq("service_id", serviceId);
        await admin.storage.from("service-receipts").remove([data.storage_path]);
        await admin.from("listing_service_receipt_cleanup").delete().eq("storage_path", data.storage_path);
      }
    }
    await admin.from("listings").delete().eq("id", id);
    await deleteUsers(admin, [owner.id]);
  }
});
