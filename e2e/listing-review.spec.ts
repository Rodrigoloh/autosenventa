import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers, e2eEnv, setRolePrivileged } from "./support";

test.describe.configure({ mode: "serial" });

async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(/\/(cuenta|staff)$/, { timeout: 60_000 });
}

/** Las cuatro declaraciones del paso 6. Hasta BR-28 se guardan en el navegador y se registran al enviar. */
async function acceptAttestations(page: Page) {
  await expect(page.getByText("Paso 6 de 7")).toBeVisible();
  for (const label of [
    "Soy propietario del vehículo o estoy autorizado para venderlo.",
    "La información que di es verdadera.",
    "Declaré las modificaciones y los problemas conocidos.",
    "Tengo documentos que acreditan la propiedad y la situación legal del auto.",
  ]) {
    const box = page.getByRole("checkbox", { name: label });
    if (!(await box.isChecked())) await page.getByText(label, { exact: true }).click();
    await expect(box).toBeChecked();
  }
}

test("propietario envía un anuncio completo y sólo un staff toma la revisión", async ({ page, browser }) => {
  test.setTimeout(300_000);
  const admin = adminClient();
  const users = await Promise.all([
    createConfirmedUser(admin, "review-owner"),
    createConfirmedUser(admin, "review-staff-a"),
    createConfirmedUser(admin, "review-staff-b"),
  ]);
  const [owner, staffA, staffB] = users;
  await setRolePrivileged(staffA.id, "staff");
  await setRolePrivileged(staffB.id, "staff");
  let listingId = "";
  try {
    const [{ data: category }, { data: brand }] = await Promise.all([
      admin.from("categories").select("id").eq("slug", "deportivos").single(),
      admin.from("brands").select("id").eq("slug", "mazda").single(),
    ]);
    const { data: model } = await admin.from("models").select("id").eq("brand_id", brand!.id).eq("slug", "mx-5").single();
    const created = await admin.from("listings").insert({
      owner_id: owner.id, title: "Revisión E2E", category_id: category!.id, brand_id: brand!.id, model_id: model!.id,
      year: 2020, mileage_km: 30000, exterior_color: "Rojo", body_style: "Convertible",
      transmission: "Manual", fuel_type: "Gasolina", price_mxn: 500000, city: "Guadalajara", state_region: "Jalisco",
      owner_description: "Vehículo conservado cuidadosamente por su propietario, con uso recreativo y toda su historia disponible para revisión detallada.",
      ownership_history: "Comprado nuevo y conservado por el mismo propietario durante toda su vida útil.",
      maintenance_history: "Servicios periódicos documentados y mantenimiento preventivo al día.",
      modifications: "Sin modificaciones", known_issues: "Ninguno",
    }).select("id").single();
    expect(created.error).toBeNull();
    listingId = created.data!.id;

    const image = Buffer.from((await readFile(join(process.cwd(), "e2e", "fixtures", "pixel.png.base64"), "utf8")).trim(), "base64");
    const media = await Promise.all(Array.from({ length: 8 }, async (_, index) => {
      const storagePath = `${listingId}/${randomUUID()}.png`;
      const uploaded = await admin.storage.from("listing-media").upload(storagePath, image, { contentType: "image/png" });
      expect(uploaded.error).toBeNull();
      return {
        listing_id: listingId,
        storage_path: storagePath,
        media_type: "image",
        mime_type: "image/png",
        file_size_bytes: image.length,
        width: 1,
        height: 1,
        uploaded_by: owner.id,
        sort_order: index,
        is_cover: index === 0,
      };
    }));
    expect((await admin.from("listing_media").insert(media)).error).toBeNull();

    await login(page, owner.email, owner.password);
    await page.goto(`/cuenta/anuncios/${listingId}/editar?paso=2`);
    await expect(page.getByText("Paso 2 de 7")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Foto \d+(, portada)?\. Opciones$/ })).toHaveCount(8);
    await expect(page.getByRole("button", { name: "Foto 1, portada. Opciones" })).toBeVisible();

    // Una subida que no llega al almacenamiento se reintenta, se marca y libera su reserva.
    await page.route("**/storage/v1/object/upload/sign/**", (route) => route.abort());
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Elegir de la galería" }).click();
    await (await chooser).setFiles({ name: "fallo-antes-de-enviar.png", mimeType: "image/png", buffer: image });
    await expect(page.getByRole("button", { name: /^fallo-antes-de-enviar\.png: .*Toca para reintentar$/ })).toBeVisible({ timeout: 60_000 });
    await expect.poll(async () => (
      await admin.from("listing_photo_uploads").select("id").eq("listing_id", listingId)
    ).data?.length, { timeout: 30_000 }).toBe(0);
    await expect(page.getByRole("button", { name: /^Foto \d+(, portada)?\. Opciones$/ })).toHaveCount(8);
    await page.unroute("**/storage/v1/object/upload/sign/**");

    // «Enviar a revisión» solo existe en el paso 7 y exige las declaraciones del paso 6.
    await expect(page.getByRole("button", { name: "Enviar a revisión" })).toHaveCount(0);
    await page.goto(`/cuenta/anuncios/${listingId}/editar?paso=7`);
    await page.getByRole("button", { name: "Enviar a revisión" }).click();
    await expect(page.getByText("Paso 6 de 7")).toBeVisible();
    await expect(page.getByText("Acepta las cuatro declaraciones.").first()).toBeVisible();
    await acceptAttestations(page);
    await page.goto(`/cuenta/anuncios/${listingId}/editar?paso=7`);
    await expect(page.getByText("Todo lo obligatorio está listo.", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Enviar a revisión" }).click();
    await expect(page).toHaveURL(new RegExp(`/cuenta/anuncios/${listingId}/vista-previa$`), { timeout: 60_000 });
    await expect(page.getByText(/Enviado a revisión/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Volver a editar" })).toHaveCount(0);

    const contexts = await Promise.all([browser.newContext(), browser.newContext()]);
    const staffPages = await Promise.all(contexts.map((context) => context.newPage()));
    await Promise.all([login(staffPages[0], staffA.email, staffA.password), login(staffPages[1], staffB.email, staffB.password)]);
    await Promise.all(staffPages.map((staffPage) => staffPage.goto(`/staff/anuncios/${listingId}`)));
    await Promise.all(staffPages.map((staffPage) => expect(staffPage.getByRole("button", { name: "Revisar anuncio" })).toBeVisible()));
    await Promise.all(staffPages.map((staffPage) => staffPage.getByRole("button", { name: "Revisar anuncio" }).click()));
    await expect.poll(async () => (await admin.from("listings").select("status").eq("id", listingId).single()).data?.status).toBe("in_review");
    const winner = await admin.from("listings").select("status,reviewer_id").eq("id", listingId).single();
    const winnerIndex = winner.data?.reviewer_id === staffA.id ? 0 : 1;
    const loserIndex = winnerIndex === 0 ? 1 : 0;
    expect([staffA.id, staffB.id]).toContain(winner.data?.reviewer_id);
    await expect(staffPages[winnerIndex].getByText("Revisión asignada a tu cuenta.", { exact: false })).toBeVisible({ timeout: 60_000 });
    await expect(staffPages[loserIndex].getByText("Otro miembro de staff tomó esta revisión.", { exact: false })).toBeVisible({ timeout: 60_000 });
    await expect(staffPages[loserIndex].getByRole("button", { name: "Revisar anuncio" })).toHaveCount(0, { timeout: 60_000 });
    expect((await admin.from("listing_status_history").select("id").eq("listing_id", listingId).eq("to_status", "in_review")).data).toHaveLength(1);

    await staffPages[winnerIndex].getByLabel("Mensaje para el propietario").fill("Actualiza la historia de mantenimiento con información verificable.");
    await staffPages[winnerIndex].getByRole("button", { name: "Solicitar cambios" }).click();
    await expect(staffPages[winnerIndex].getByText("Cambios solicitados al propietario.")).toBeVisible({ timeout: 60_000 });
    await expect.poll(async () => (await admin.from("listings").select("status").eq("id", listingId).single()).data?.status).toBe("changes_requested");
    await Promise.all(contexts.map((context) => context.close()));

    await page.goto(`/cuenta/anuncios/${listingId}/editar?paso=7`);
    await expect(page.getByText("El equipo pidió cambios")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("Actualiza la historia de mantenimiento con información verificable.")).toBeVisible();
    await page.goto(`/cuenta/anuncios/${listingId}/editar?paso=6`);
    await acceptAttestations(page);
    await page.goto(`/cuenta/anuncios/${listingId}/editar?paso=7`);
    await page.getByRole("button", { name: "Enviar a revisión" }).click();
    await expect(page.getByText(/Enviado a revisión/)).toBeVisible({ timeout: 60_000 });
    expect((await admin.from("listing_submissions").select("id").eq("listing_id", listingId)).data).toHaveLength(2);
    expect((await admin.from("listing_status_history").select("id").eq("listing_id", listingId).eq("to_status", "submitted")).data).toHaveLength(2);
    expect((await admin.from("listing_review_decisions").select("id").eq("listing_id", listingId)).data).toHaveLength(1);
    expect((await createClient(e2eEnv.supabaseUrl, e2eEnv.publishableKey).from("listings").select("id").eq("id", listingId)).data).toEqual([]);
  } finally {
    if (listingId) {
      const objects = await admin.storage.from("listing-media").list(listingId, { limit: 100 });
      const paths = (objects.data ?? []).map((item) => `${listingId}/${item.name}`);
      if (paths.length) await admin.storage.from("listing-media").remove(paths);
      await admin.from("listings").delete().eq("id", listingId);
    }
    await deleteUsers(admin, users.map((user) => user.id).reverse());
  }
});
