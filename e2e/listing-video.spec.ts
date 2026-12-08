import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect as baseExpect, test, type Page } from "@playwright/test";
import { adminClient, anonymousClient, createConfirmedUser, deleteUsers, setRolePrivileged } from "./support";

const expect = baseExpect.configure({ timeout: 45_000 });
const fixture = (name: string) => readFile(join(process.cwd(), "e2e", "fixtures", name));
const LIMITE = "Máximo 60 segundos y 50 MB; graba en 720p si es muy pesado.";

async function login(page: Page, email: string, password: string, destino: RegExp = /\/cuenta$/) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(destino);
}

const galeriaDeVideo = (page: Page) => page.locator('input[type="file"][accept^="video/"]:not([capture])');

test("video BR-33: se sube, se verifica, suma 4 puntos; dueño y staff lo ven con enlace temporal y sin sesión no", async ({ page, browser }) => {
  test.setTimeout(300_000);
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "video-owner");
  const staff = await createConfirmedUser(admin, "video-staff");
  await setRolePrivileged(staff.id, "staff");
  const created = await admin.from("listings").insert({ owner_id: owner.id, title: "Video BR-33", brand_text: "Mazda", model_text: "MX-5", year: 2016 }).select("id").single();
  const listingId = created.data!.id as string;
  const ownerClient = anonymousClient();
  await ownerClient.auth.signInWithPassword({ email: owner.email, password: owner.password });
  const puntaje = async () => {
    const { data } = await ownerClient.rpc("get_listing_completeness", { target_listing_id: listingId });
    return (data as { breakdown: { key: string; earned: number }[] }).breakdown.find((item) => item.key === "video")?.earned;
  };
  try {
    expect(await puntaje()).toBe(0);
    await login(page, owner.email, owner.password);
    await page.goto(`/cuenta/anuncios/${listingId}/editar?tarjeta=fotos`);
    await galeriaDeVideo(page).setInputFiles({ name: "video-corto.mp4", mimeType: "video/mp4", buffer: await fixture("video-corto.mp4") });
    await expect(page.getByText("Video guardado")).toBeVisible({ timeout: 90_000 });
    const row = await admin.from("listing_videos").select("status").eq("listing_id", listingId).not("storage_path", "is", null).single();
    expect(row.data?.status).toBe("ready");
    expect(await puntaje()).toBe(4);

    // Dueño: enlace temporal firmado.
    await page.getByRole("button", { name: "Ver", exact: true }).click();
    await expect(page.getByLabel("Video del anuncio")).toHaveAttribute("src", /listing-videos.*token=/);

    // Sin sesión: ni ruta del video ni ficha pública mientras no esté publicado.
    expect((await anonymousClient().rpc("get_listing_video_path", { target_listing_id: listingId })).data ?? null).toBeNull();
    const anon = await browser.newContext();
    const anonPage = await anon.newPage();
    const publica = await anonPage.goto(`/autos/${listingId}`);
    expect(publica?.status()).toBe(404);
    await expect(anonPage.locator("video")).toHaveCount(0);
    await anon.close();

    // Staff: la misma RPC que firma el enlace temporal (getSignedListingVideo) le da la ruta antes de publicar.
    const staffClient = anonymousClient();
    await staffClient.auth.signInWithPassword({ email: staff.email, password: staff.password });
    const ruta = await staffClient.rpc("get_listing_video_path", { target_listing_id: listingId });
    expect(ruta.data).toEqual(expect.stringContaining(listingId));
    const firmado = await admin.storage.from("listing-videos").createSignedUrl(String(ruta.data), 120);
    expect((await fetch(firmado.data!.signedUrl)).status).toBe(200);

    // Quitar: vuelve a 0 puntos.
    await page.getByRole("button", { name: "Quitar", exact: true }).click();
    await expect(page.getByRole("button", { name: "Elegir de galería" })).toBeVisible();
    await expect.poll(puntaje).toBe(0);
  } finally {
    await admin.from("listings").delete().eq("id", listingId);
    await deleteUsers(admin, [owner.id, staff.id]);
  }
});

test("video BR-33: más de 60 s o más de 50 MB se rechaza en el navegador con un mensaje claro", async ({ page }) => {
  test.setTimeout(120_000);
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "video-limit");
  const created = await admin.from("listings").insert({ owner_id: owner.id, title: "Video límite", brand_text: "Mazda", model_text: "MX-5", year: 2016 }).select("id").single();
  const listingId = created.data!.id as string;
  try {
    await login(page, owner.email, owner.password);
    await page.goto(`/cuenta/anuncios/${listingId}/editar?tarjeta=fotos`);
    await galeriaDeVideo(page).setInputFiles({ name: "video-largo-65s.mp4", mimeType: "video/mp4", buffer: await fixture("video-largo-65s.mp4") });
    await expect(page.getByRole("alert").filter({ hasText: "Dura" })).toContainText(LIMITE);
    await galeriaDeVideo(page).setInputFiles({ name: "grande.mp4", mimeType: "video/mp4", buffer: Buffer.alloc(50_000_001) });
    await expect(page.getByRole("alert").filter({ hasText: "Pesa" })).toContainText(LIMITE);
    expect((await admin.from("listing_videos").select("id").eq("listing_id", listingId)).data).toEqual([]);
  } finally {
    await admin.from("listings").delete().eq("id", listingId);
    await deleteUsers(admin, [owner.id]);
  }
});
