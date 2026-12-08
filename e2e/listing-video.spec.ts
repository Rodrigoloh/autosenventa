import { expect as baseExpect, test } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

const expect = baseExpect.configure({ timeout: 45_000 });

// TODO: necesita un MP4 real de fixture; el Chromium de Playwright no codifica MP4 con MediaRecorder (0 bytes).
test.fixme("el dueño sube un video de 2 s (BR-33), lo ve con URL firmada, suma al puntaje y lo quita", async ({ page }) => {
  test.setTimeout(240_000);
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "video-owner");
  const created = await admin.from("listings").insert({ owner_id: owner.id, title: "Video BR-33", brand_text: "Mazda", model_text: "MX-5", year: 2016 }).select("id").single();
  const listingId = created.data!.id as string;
  try {
    await page.goto("/login");
    await page.getByLabel("Correo").fill(owner.email);
    await page.getByLabel("Contraseña").fill(owner.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page).toHaveURL(/\/cuenta$/);
    await page.goto(`/cuenta/anuncios/${listingId}/editar?tarjeta=fotos`);
    await expect(page.getByRole("button", { name: "Elegir de galería" })).toBeVisible();

    // MP4 de 2 s grabado en el navegador (MediaRecorder): sin depender de ffmpeg.
    const mp4 = await page.evaluate(async () => {
      const canvas = Object.assign(document.createElement("canvas"), { width: 320, height: 180 });
      const ctx = canvas.getContext("2d")!;
      const stream = canvas.captureStream(15);
      const recorder = new MediaRecorder(stream, { mimeType: "video/mp4" });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => chunks.push(event.data);
      const done = new Promise((resolve) => { recorder.onstop = resolve; });
      recorder.start(250);
      const start = performance.now();
      await new Promise<void>((resolve) => { const draw = () => { ctx.fillStyle = `hsl(${(performance.now() - start) / 10} 60% 40%)`; ctx.fillRect(0, 0, 320, 180); if (performance.now() - start < 2000) requestAnimationFrame(draw); else resolve(); }; draw(); });
      recorder.stop(); await done;
      return Array.from(new Uint8Array(await new Blob(chunks, { type: "video/mp4" }).arrayBuffer()));
    });
    await page.locator('input[type="file"][accept^="video/"]:not([capture])').setInputFiles({ name: "arranque.mp4", mimeType: "video/mp4", buffer: Buffer.from(mp4) });
    await expect(page.getByText("Video guardado")).toBeVisible({ timeout: 90_000 });
    const row = await admin.from("listing_videos").select("status,storage_path").eq("listing_id", listingId).not("storage_path", "is", null).single();
    expect(row.data?.status).toBe("ready");

    await page.getByRole("button", { name: "Ver", exact: true }).click();
    await expect(page.getByLabel("Video del anuncio")).toHaveAttribute("src", /listing-videos/);

    await page.getByRole("button", { name: "Quitar", exact: true }).click();
    await expect(page.getByRole("button", { name: "Elegir de galería" })).toBeVisible();
    expect((await admin.from("listing_videos").select("id").eq("listing_id", listingId).not("storage_path", "is", null)).data).toEqual([]);
  } finally {
    await admin.from("listings").delete().eq("id", listingId);
    await deleteUsers(admin, [owner.id]);
  }
});

test("un video de más de 60 s o 50 MB se rechaza en el navegador con un mensaje claro", async ({ page }) => {
  test.setTimeout(120_000);
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "video-limit");
  const created = await admin.from("listings").insert({ owner_id: owner.id, title: "Video límite", brand_text: "Mazda", model_text: "MX-5", year: 2016 }).select("id").single();
  const listingId = created.data!.id as string;
  try {
    await page.goto("/login");
    await page.getByLabel("Correo").fill(owner.email);
    await page.getByLabel("Contraseña").fill(owner.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page).toHaveURL(/\/cuenta$/);
    await page.goto(`/cuenta/anuncios/${listingId}/editar?tarjeta=fotos`);
    await page.locator('input[type="file"][accept^="video/"]:not([capture])').setInputFiles({ name: "grande.mp4", mimeType: "video/mp4", buffer: Buffer.alloc(50_000_001) });
    await expect(page.getByRole("alert").filter({ hasText: "Pesa" })).toContainText("Máximo 60 segundos y 50 MB; graba en 720p si es muy pesado.");
  } finally {
    await admin.from("listings").delete().eq("id", listingId);
    await deleteUsers(admin, [owner.id]);
  }
});
