import { expect, test } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

test("el comprobante privado permanece al editar el servicio", async ({ page, playwright }) => {
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "rich-edit");
  const id = crypto.randomUUID();
  let serviceId: string | undefined;
  try {
    expect((await admin.from("listings").insert({ id, owner_id: owner.id, title: "Rich edit", status: "draft" })).error).toBeNull();
    expect((await admin.from("listing_equipment").insert({ listing_id: id, name: "Original" })).error).toBeNull();
    expect((await admin.from("listing_documentation").insert({ listing_id: id, keys_count: 2 })).error).toBeNull();
    expect((await admin.from("listing_service_records").insert({listing_id:id,description:"Servicio inicial",service_date:"2025-01-01"})).error).toBeNull();
    await page.goto("/login");
    await page.getByLabel("Correo").fill(owner.email);
    await page.getByLabel("Contraseña").fill(owner.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page).toHaveURL(/\/cuenta$/);
    await page.goto(`/cuenta/anuncios/${id}/editar`);
    const persisted = await admin.from('listing_service_records').select('id').eq('listing_id', id).single();
    serviceId = persisted.data!.id;
    const receipt = page.getByLabel(/Adjunto privado/);
    await receipt.setInputFiles({ name: 'comprobante.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF') });
    await expect(page.getByRole('link', { name: 'Descargar comprobante privado' })).toBeVisible();
    const href = '/api/account/service-receipt/' + serviceId;
    expect((await page.request.get(href)).status()).toBe(200);
    const anonymous = await playwright.request.newContext({ baseURL: new URL(page.url()).origin });
    try { expect((await anonymous.get(href)).status()).toBe(404); } finally { await anonymous.dispose(); }
    await page.getByLabel('Descripción del servicio').fill('Servicio actualizado');
    await page.getByRole('button', { name: 'Guardar ficha enriquecida' }).click();
    await expect.poll(async () => (await admin.from('listing_service_records').select('description').eq('id', serviceId!).single()).data?.description).toBe('Servicio actualizado');
    expect((await page.request.get(href)).status()).toBe(200);
    await page.getByRole('button', { name: 'Quitar adjunto' }).click();
    await expect(page.getByRole('link', { name: 'Descargar comprobante privado' })).toHaveCount(0);
  } finally {
    if (serviceId) {
      const { data } = await admin.from('listing_service_receipts').select('storage_path').eq('service_id', serviceId).maybeSingle();
      if (data) {
        await admin.from('listing_service_receipts').delete().eq('service_id', serviceId);
        await admin.storage.from('service-receipts').remove([data.storage_path]);
        await admin.from('listing_service_receipt_cleanup').delete().eq('storage_path', data.storage_path);
      }
    }
    await admin.from("listings").delete().eq("id", id);
    await deleteUsers(admin, [owner.id]);
  }
});
