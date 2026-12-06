import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { expect as baseExpect, test } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

const expect = baseExpect.configure({ timeout: 60_000 });

test.describe.configure({ mode: "serial" });

test.describe("Fotografías privadas del borrador", () => {
  const admin = adminClient();
  const userIds: string[] = [];
  let listingId = "";

  test.afterAll(async () => {
    if (listingId) {
      const listed = await admin.storage.from("listing-media").list(listingId, { limit: 100 });
      const paths = (listed.data ?? []).map((item) => `${listingId}/${item.name}`);
      if (paths.length) await admin.storage.from("listing-media").remove(paths);
      await admin.from("listings").delete().eq("id", listingId);
    }
    await deleteUsers(admin, userIds.reverse());
  });

  test("sube, administra, previsualiza y elimina un borrador con fotografías", async ({ page }) => {
    test.setTimeout(300_000);
    const owner = await createConfirmedUser(admin, "photo-ui-owner");
    userIds.push(owner.id);
    const listing = await admin.from("listings").insert({ owner_id: owner.id, title: "Draft fotos UI" }).select("id").single();
    expect(listing.error).toBeNull();
    listingId = listing.data!.id;
    const editor = `/cuenta/anuncios/${listingId}/editar?paso=2`;

    await page.goto(editor);
    await expect(page).toHaveURL(/\/login$/);
    await page.getByLabel("Correo").fill(owner.email);
    await page.getByLabel("Contraseña").fill(owner.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page).toHaveURL(/\/cuenta$/);
    await page.goto(editor);
    await expect(page.getByText("Paso 2 de 7")).toBeVisible();
    await expect(page.getByText("0 / 6 mínimo")).toBeVisible();

    const gallery = page.locator('input[type="file"][multiple]');
    const photos = page.getByRole("list", { name: "Fotos subidas" }).getByRole("button", { name: /^Foto \d+.*Opciones$/ });
    const image = Buffer.from((await readFile(join(process.cwd(), "e2e", "fixtures", "pixel.png.base64"), "utf8")).trim(), "base64");
    const tagger = page.getByRole("dialog", { name: "Etiquetar fotos" });
    await gallery.setInputFiles({ name: "vehiculo.png", mimeType: "image/png", buffer: image });
    // Al terminar un lote con fotos sin toma, el etiquetador abre solo; un toque asigna la toma.
    await expect(tagger).toBeVisible();
    await tagger.getByRole("button", { name: "Frente ¾", exact: true }).click();
    await expect(tagger).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Foto 1, portada, Frente ¾/ })).toBeVisible();
    await expect(page.getByText("1 / 6 mínimo")).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: /^Foto 1, portada, Frente ¾/ })).toBeVisible();

    const stored = await admin.from("listing_media")
      .select("storage_path,mime_type,width,height,sort_order,is_cover,variants")
      .eq("listing_id", listingId)
      .single();
    expect(stored.error).toBeNull();
    expect(stored.data).toMatchObject({ mime_type: "image/webp", width: 1, height: 1, sort_order: 0, is_cover: true });
    expect(Object.keys(stored.data!.variants).sort()).toEqual(["card", "detail", "gallery", "thumbnail"]);
    expect(stored.data!.storage_path).toBe(stored.data!.variants.gallery.path);
    const initialObjects = await admin.storage.from("listing-media").list(listingId, { limit: 100 });
    expect(initialObjects.data?.map(object => `${listingId}/${object.name}`).sort()).toEqual(
      Object.values(stored.data!.variants as Record<string, { path: string }>).map(asset => asset.path).sort(),
    );

    await gallery.setInputFiles([
      { name: "lateral.png", mimeType: "image/png", buffer: image },
      { name: "interior.png", mimeType: "image/png", buffer: image },
    ]);
    await expect(photos).toHaveCount(3);
    await expect(page.getByText("3 / 6 mínimo")).toBeVisible();
    await expect(tagger).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tagger).toHaveCount(0);

    // Tocar una foto abre el etiquetador: portada, mover y quitar.
    await page.getByRole("button", { name: /^Foto 2, sin toma/ }).click();
    await tagger.getByRole("button", { name: "Usar como portada" }).click();
    await expect(page.getByText("Fotos guardadas.")).toBeVisible();
    await expect(tagger.getByRole("button", { name: "Es la portada" })).toBeVisible();
    await tagger.getByRole("button", { name: "Mover antes" }).click();
    await expect(tagger.getByText("Foto 1 de 3")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: /^Foto 1, portada, sin toma/ })).toBeVisible();

    await expect.poll(async () => (await admin.from("listing_media").select("is_cover").eq("listing_id", listingId).order("sort_order")).data?.[0]?.is_cover).toBe(true);
    let managed = await admin.from("listing_media").select("id,sort_order,is_cover").eq("listing_id", listingId).order("sort_order");
    expect(managed.data?.map((item) => item.sort_order)).toEqual([0, 1, 2]);
    expect(managed.data?.filter((item) => item.is_cover)).toHaveLength(1);
    expect(managed.data?.[0].is_cover).toBe(true);

    await page.getByRole("button", { name: /^Foto 3,/ }).click();
    await tagger.getByRole("button", { name: "Quitar foto" }).click();
    await tagger.getByRole("button", { name: "Sí, quitar foto" }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByText("Foto quitada.")).toBeVisible();
    await expect(photos).toHaveCount(2);
    await expect.poll(async () => (await admin.from("listing_media").select("id").eq("listing_id", listingId)).data?.length).toBe(2);
    managed = await admin.from("listing_media").select("id,sort_order,is_cover").eq("listing_id", listingId).order("sort_order");
    expect(managed.data?.map((item) => item.sort_order)).toEqual([0, 1]);
    expect(managed.data?.filter((item) => item.is_cover)).toHaveLength(1);
    await expect.poll(async () => (await admin.storage.from("listing-media").list(listingId, { limit: 100 })).data?.length).toBe(8);

    await page.getByRole("button", { name: "Más opciones" }).click();
    await page.getByRole("menuitem", { name: "Vista previa" }).click();
    await expect(page.getByText("Vista previa privada. Este anuncio todavía no está publicado.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Abrir fotografía principal" })
      .getByRole("img", { name: "Fotografía principal del vehículo" })).toBeVisible();

    // Un archivo que no es imagen no se sube ni deja reservas.
    await page.goto(editor);
    await gallery.setInputFiles({ name: "contenido-falso.png", mimeType: "image/png", buffer: Buffer.from("no-es-una-imagen") });
    await expect(page.getByRole("button", { name: /^contenido-falso\.png: .*Toca para reintentar$/ })).toBeVisible();
    await expect(photos).toHaveCount(2);
    expect((await admin.from("listing_media").select("id").eq("listing_id", listingId)).data).toHaveLength(2);
    await expect.poll(async () => (await admin.from("listing_photo_uploads").select("id").eq("listing_id", listingId)).data?.length).toBe(0);

    // Reservas vencidas o sin objeto se limpian desde el paso de fotos.
    const expiredReservationId = randomUUID();
    const expiredPath = `${listingId}/${randomUUID()}.png`;
    expect((await admin.storage.from("listing-media").upload(expiredPath, image, { contentType: "image/png" })).error).toBeNull();
    expect((await admin.from("listing_photo_uploads").insert({
      id: expiredReservationId, listing_id: listingId, requested_by: owner.id, storage_path: expiredPath,
      expected_mime_type: "image/png", expected_size_bytes: image.length,
      created_at: new Date(Date.now() - 120_000).toISOString(), expires_at: new Date(Date.now() - 60_000).toISOString(),
    })).error).toBeNull();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Subidas pendientes" })).toBeVisible();
    await expect(page.getByText(/Expirada/)).toBeVisible();
    await page.getByRole("button", { name: "Cancelar y limpiar subida" }).click();
    await expect.poll(async () => (await admin.from("listing_photo_uploads").select("id").eq("id", expiredReservationId)).data?.length).toBe(0);
    const storedAfterCleanup = await admin.storage.from("listing-media").list(listingId, { limit: 100 });
    expect(storedAfterCleanup.data?.some((item) => `${listingId}/${item.name}` === expiredPath)).toBe(false);

    // Eliminar el borrador borra fotos, reservas y objetos.
    await page.getByRole("button", { name: "Más opciones" }).click();
    await page.getByRole("menuitem", { name: "Eliminar borrador" }).click();
    const dialog = page.getByRole("dialog", { name: "Eliminar borrador" });
    await dialog.getByLabel("Escribe ELIMINAR para confirmar.").fill("ELIMINAR");
    await dialog.getByRole("button", { name: "Eliminar borrador" }).click();
    await expect(page).toHaveURL(/\/cuenta\/anuncios$/);
    expect((await admin.from("listings").select("id").eq("id", listingId)).data).toHaveLength(0);
    expect((await admin.from("listing_media").select("id").eq("listing_id", listingId)).data).toHaveLength(0);
    expect((await admin.from("listing_photo_uploads").select("id").eq("listing_id", listingId)).data).toHaveLength(0);
    await expect.poll(async () => (await admin.storage.from("listing-media").list(listingId, { limit: 100 })).data?.length).toBe(0);
  });
});
