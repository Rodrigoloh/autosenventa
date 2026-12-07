import { expect, test, type Page } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

test.describe.configure({ mode: "serial" });

const saved = (page: Page) => expect(page.getByText("Guardado", { exact: true })).toBeVisible({ timeout: 30_000 });
const seguir = (page: Page) => page.getByRole("button", { name: "Seguir", exact: true }).click();
const titulo = (page: Page, texto: string) => expect(page.getByRole("heading", { name: texto })).toBeVisible({ timeout: 15_000 });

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

    // Bienvenida → Cuéntanos (a mano) → Fotos (después) → Lo básico.
    await titulo(page, "Armemos la ficha de tu auto");
    await expect(page.getByRole("button", { name: /^Ver ficha: Tu auto, 0 de 100$/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Enviar a revisión" })).toHaveCount(0);
    await page.getByRole("button", { name: "Empezar" }).click();
    await titulo(page, "Cuéntanos de tu auto");
    await page.getByRole("button", { name: "Prefiero llenarlo a mano" }).click();
    await expect(page.getByRole("button", { name: "Después" })).toBeVisible();
    await page.getByRole("button", { name: "Después" }).click();
    await titulo(page, "¿Qué auto es?");

    await expect(page.getByLabel("Modelo")).toBeDisabled();
    await page.getByLabel("Marca").selectOption({ label: "Mazda" });
    await page.getByLabel("Modelo").fill("MX-5");
    // Cambiar de marca limpia el modelo.
    await page.getByLabel("Marca").selectOption({ label: "Ford" });
    await expect(page.getByLabel("Modelo")).toHaveValue("");
    await page.getByLabel("Marca").selectOption({ label: "Mazda" });
    await page.getByLabel("Modelo").fill("MX-5");
    await page.getByLabel("Versión").fill("Grand Touring");
    await page.getByLabel("Año").selectOption("2016");
    await page.getByLabel("Kilometraje").fill("55000");
    await expect(page.getByLabel("Kilometraje")).toHaveValue("55,000");
    await page.getByLabel("Precio").fill("420000");
    await expect(page.getByLabel("Precio")).toHaveValue("420,000");
    await page.getByLabel("Ciudad").fill("Guadalajara");
    await page.getByLabel("Estado").selectOption("Jalisco");
    await saved(page);
    await expect(page.getByRole("button", { name: /^Ver ficha: 2016 Mazda MX-5/ })).toBeVisible();

    // Técnica
    await seguir(page);
    await titulo(page, "Lo que trae por dentro");
    await page.getByLabel("Transmisión").selectOption("Manual");
    await page.getByLabel("Carrocería").selectOption("Convertible");
    await page.getByLabel("Categoría").selectOption({ label: "Clásicos" });
    await page.getByLabel("Color exterior").fill("Rojo");
    await saved(page);
    await expect.poll(async () => (await admin.from("listings").select("title,status,price_mxn,mileage_km,city,state_region,transmission").eq("id", listingId).single()).data, { timeout: 30_000 })
      .toMatchObject({ title: "2016 Mazda MX-5 Grand Touring", status: "draft", price_mxn: 420000, mileage_km: 55000, city: "Guadalajara", state_region: "Jalisco", transmission: "Manual" });

    // Historia: la corta muestra cuánto falta; la tarjeta no bloquea.
    await seguir(page);
    await titulo(page, "¿Cuál es su historia?");
    const story = "Un roadster cuidado y usado los fines de semana.";
    await page.getByRole("textbox", { name: /^Historia/ }).fill(story);
    await expect(page.getByText(`${story.length} / 120 mínimo`)).toBeVisible();
    await saved(page);
    await expect.poll(async () => (await admin.from("listings").select("owner_description").eq("id", listingId).single()).data?.owner_description).toBe(story);

    // La mini ficha lleva a Revisar, que marca lo que falta y ofrece la vista previa.
    await page.getByRole("button", { name: /^Ver ficha:/ }).click();
    await expect(page.getByRole("button", { name: "Enviar a revisión" })).toBeVisible();
    await page.getByRole("link", { name: "Ver vista previa completa" }).click();
    await expect(page.getByText("Vista previa privada. Este anuncio todavía no está publicado.")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("heading", { name: "2016 Mazda MX-5 Grand Touring" })).toBeVisible();
    await expect(page.getByText(story)).toBeVisible();
    await expect(page.getByRole("button", { name: "Enviar a revisión" })).toHaveCount(0);
    expect(await page.locator("body").innerText()).not.toContain("editorial_description");

    // Un ?paso= explícito abre esa tarjeta aunque la última visitada sea Revisar.
    await page.goto(`/cuenta/anuncios/${listingId}/editar?paso=3`);
    await titulo(page, "Así quedaría su historia");
    await expect(page.getByRole("textbox", { name: /^Historia/ })).toHaveValue(story);

    // Cerrar sesión y volver: «Continuar donde te quedaste» abre Revisar, donde se quedó, con lo guardado.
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
    await expect(resume).toContainText("Paso 7 · Revisar y enviar");
    await resume.click();
    await page.waitForURL((url) => url.pathname === `/cuenta/anuncios/${listingId}/editar` && url.search === "?paso=7");
    await expect(page.getByText(story)).toBeVisible();

    // Eliminar exige escribir ELIMINAR; vive al final de Revisar.
    await page.getByRole("button", { name: "Eliminar borrador" }).click();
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

  test("con texto leído pasa por «Esto entendimos» y lo detectado llega a la ficha", async ({ page }) => {
    test.setTimeout(180_000);
    const owner = await createConfirmedUser(admin, "draft-lector");
    userIds.push(owner.id);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await page.getByLabel("Correo").fill(owner.email);
    await page.getByLabel("Contraseña").fill(owner.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page).toHaveURL(/\/cuenta$/);
    await page.goto("/cuenta/anuncios/nuevo");
    await page.getByRole("button", { name: "Crear anuncio" }).click();
    await expect(page).toHaveURL(/\/editar/, { timeout: 60_000 });
    listingIds.push(page.url().match(/anuncios\/([0-9a-f-]{36})\/editar/)![1]);

    await page.getByRole("button", { name: "Empezar" }).click();
    await page.locator("#cuenta-texto").fill("Mazda MX-5 2016, 55,000 km, manual, convertible rojo. Precio 420 mil. Guadalajara, Jalisco.");
    await page.getByRole("button", { name: "Leer y seguir" }).click();
    await titulo(page, "Esto entendimos");
    await expect(page.getByRole("button", { name: /^Ver ficha: 2016 Mazda MX-5/ })).toBeVisible();
    await page.getByRole("button", { name: "Todo bien" }).click();
    await titulo(page, "Ahora, las fotos");
  });
});
