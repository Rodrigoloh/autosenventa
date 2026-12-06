import { expect, test, type Page } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

test.describe.configure({ mode: "serial" });

/** Elige un valor en la hoja de marca o modelo del paso 1. */
async function pick(page: Page, field: "Marca" | "Modelo", search: string, option: string) {
  await page.getByRole("button", { name: new RegExp(`^${field} `) }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("searchbox").fill(search);
  await sheet.getByRole("button", { name: option, exact: true }).click();
  await expect(sheet).toHaveCount(0);
}

const saved = (page: Page) => expect(page.getByText(/Guardado hace/).first()).toBeVisible({ timeout: 30_000 });

test.describe("Borrador de anuncio del propietario", () => {
  const admin = adminClient();
  const userIds: string[] = [];
  const listingIds: string[] = [];

  test.afterAll(async () => {
    for (const id of listingIds) await admin.from("listings").delete().eq("id", id);
    await deleteUsers(admin, userIds.reverse());
  });

  test("crea, guarda solo, retoma en el paso donde se quedó, previsualiza y elimina un draft privado", async ({ page }) => {
    test.setTimeout(360_000);
    const owner = await createConfirmedUser(admin, "draft-owner");
    const other = await createConfirmedUser(admin, "draft-other");
    userIds.push(owner.id, other.id);

    const foreign = await admin.from("listings").insert({ owner_id: other.id, title: "Ajeno" }).select("id").single();
    expect(foreign.error).toBeNull();
    listingIds.push(foreign.data!.id);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/cuenta/anuncios");
    await expect(page).toHaveURL(/\/login$/);
    await page.getByLabel("Correo").fill(owner.email);
    await page.getByLabel("Contraseña").fill(owner.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page).toHaveURL(/\/cuenta$/);

    expect((await page.goto(`/cuenta/anuncios/${foreign.data!.id}/editar`))?.status()).toBe(404);
    expect((await page.goto(`/cuenta/anuncios/${foreign.data!.id}/vista-previa`))?.status()).toBe(404);

    await page.goto("/cuenta/anuncios/nuevo");
    await page.getByRole("button", { name: "Crear anuncio" }).click();
    await expect(page).toHaveURL(/\/cuenta\/anuncios\/[0-9a-f-]{36}\/editar/, { timeout: 60_000 });
    const listingId = page.url().match(/anuncios\/([0-9a-f-]{36})\/editar/)![1];
    listingIds.push(listingId);

    const created = await admin.from("listings").select("owner_id,status,is_featured,editorial_description").eq("id", listingId).single();
    expect(created.data).toEqual({ owner_id: owner.id, status: "draft", is_featured: false, editorial_description: null });
    expect((await admin.from("listings").select("id").eq("owner_id", owner.id)).data).toHaveLength(1);

    // Paso 1
    await expect(page.getByText("Paso 1 de 7")).toBeVisible();
    await expect(page.getByText("Tu ficha está al 0 %").first()).toBeAttached();
    await expect(page.getByRole("button", { name: "Enviar a revisión" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Modelo / })).toBeDisabled();
    await pick(page, "Marca", "maz", "Mazda");
    await pick(page, "Modelo", "mx", "MX-5");
    // Cambiar de marca limpia el modelo.
    await pick(page, "Marca", "for", "Ford");
    await expect(page.getByRole("button", { name: /^Modelo / })).toContainText("Elige el modelo");
    await pick(page, "Marca", "maz", "Mazda");
    await pick(page, "Modelo", "mx", "MX-5");
    await page.getByLabel("Versión").fill("Grand Touring");
    await page.getByLabel("Año").fill("2016");
    await expect(page.getByLabel("Año")).toHaveValue("2016");
    await page.getByLabel("Kilometraje").fill("55000");
    await expect(page.getByLabel("Kilometraje")).toHaveValue("55,000");
    await page.getByLabel("Precio").fill("420000");
    await expect(page.getByLabel("Precio")).toHaveValue("420,000");
    await page.getByLabel("Ciudad").fill("Guadalajara");
    await page.getByLabel("Estado").selectOption("Jalisco");
    await page.getByRole("radio", { name: "Manual" }).click();
    await expect(page.getByRole("radio", { name: "Manual" })).toBeChecked();
    await page.getByRole("radio", { name: "Convertible" }).click();
    await page.getByLabel("Color exterior").fill("Rojo");
    await page.getByLabel("Categoría").selectOption({ label: "Clásicos" });
    await saved(page);

    await expect.poll(async () => (await admin.from("listings").select("title,status,price_mxn,mileage_km,city,state_region,transmission").eq("id", listingId).single()).data, { timeout: 30_000 })
      .toMatchObject({ title: "2016 Mazda MX-5 Grand Touring", status: "draft", price_mxn: 420000, mileage_km: 55000, city: "Guadalajara", state_region: "Jalisco", transmission: "Manual" });

    // Paso 2 sin fotos: «Siguiente» no avanza, marca el faltante y lo explica.
    await page.getByRole("button", { name: /^Siguiente/ }).click();
    await expect(page.getByText("Paso 2 de 7")).toBeVisible();
    await page.getByRole("button", { name: /^Siguiente/ }).click();
    await expect(page.getByText("Agrega al menos 6 fotos.").first()).toBeVisible();
    await expect(page.getByText("Paso 2 de 7")).toBeVisible();
    // Se puede saltar a cualquier paso desde la lista.
    await page.getByRole("button", { name: /^Paso 2 de 7/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: /Historia/ }).click();

    // Paso 3: la historia corta se marca y se explica en una frase; el paso no cambia.
    await expect(page.getByText("Paso 3 de 7")).toBeVisible();
    const story = "Un roadster cuidado y usado los fines de semana.";
    await page.getByLabel("Su historia").fill(story);
    await page.getByRole("button", { name: /^Siguiente/ }).click();
    await expect(page.getByText(`A la historia le faltan ${120 - story.length} caracteres.`).first()).toBeVisible();
    await expect(page.getByText("Paso 3 de 7")).toBeVisible();
    await expect(page.getByLabel("Su historia")).toBeFocused();
    await saved(page);
    await expect.poll(async () => (await admin.from("listings").select("owner_description").eq("id", listingId).single()).data?.owner_description).toBe(story);

    // Vista previa desde el menú ⋯
    await page.getByRole("button", { name: "Más opciones" }).click();
    await page.getByRole("menuitem", { name: "Vista previa" }).click();
    await expect(page.getByText("Vista previa privada. Este anuncio todavía no está publicado.")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("heading", { name: "2016 Mazda MX-5 Grand Touring" })).toBeVisible();
    await expect(page.getByText(story)).toBeVisible();
    await expect(page.getByRole("button", { name: "Enviar a revisión" })).toHaveCount(0);
    expect(await page.locator("body").innerText()).not.toContain("editorial_description");

    // Cerrar sesión y volver: «Continuar donde te quedaste» abre el paso 3 con lo guardado.
    await page.goto("/cuenta");
    await page.getByRole("button", { name: /Menú de usuario/ }).click();
    await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
    await page.getByLabel("Correo").fill(owner.email);
    await page.getByLabel("Contraseña").fill(owner.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page).toHaveURL(/\/cuenta$/);
    await page.goto("/cuenta/anuncios");
    await expect(page.getByRole("heading", { name: "2016 Mazda MX-5 Grand Touring" })).toBeVisible();
    const resume = page.getByRole("link", { name: /Continuar donde te quedaste/ });
    await expect(resume).toContainText("Paso 3 · Historia");
    await resume.click();
    await expect(page).toHaveURL(new RegExp(`/cuenta/anuncios/${listingId}/editar\\?paso=3$`));
    await expect(page.getByLabel("Su historia")).toHaveValue(story);
    await page.getByRole("button", { name: /^Paso 3 de 7/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: /El auto/ }).click();
    await expect(page.getByLabel("Versión")).toHaveValue("Grand Touring");
    await expect(page.getByRole("button", { name: /^Marca / })).toContainText("Mazda");

    // Eliminar exige escribir ELIMINAR; no hay botón de eliminar en el formulario.
    await expect(page.getByRole("main").getByRole("button", { name: "Eliminar borrador" })).toHaveCount(0);
    await page.getByRole("button", { name: "Más opciones" }).click();
    await page.getByRole("menuitem", { name: "Eliminar borrador" }).click();
    const dialog = page.getByRole("dialog", { name: "Eliminar borrador" });
    const confirm = dialog.getByRole("button", { name: "Eliminar borrador" });
    await expect(confirm).toBeDisabled();
    await dialog.getByLabel("Escribe ELIMINAR para confirmar.").fill("eliminar");
    await expect(confirm).toBeDisabled();
    await dialog.getByLabel("Escribe ELIMINAR para confirmar.").fill("ELIMINAR");
    await confirm.click();
    await expect(page).toHaveURL(/\/cuenta\/anuncios$/, { timeout: 30_000 });
    await expect(page.getByRole("heading", { name: "2016 Mazda MX-5 Grand Touring" })).toHaveCount(0);
    expect((await admin.from("listings").select("id").eq("id", listingId)).data).toEqual([]);
  });
});
