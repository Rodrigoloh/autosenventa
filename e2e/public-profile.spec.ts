import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { adminClient, anonymousClient, createConfirmedUser, deleteUsers, e2eEnv, mailpitLinkFor, setRolePrivileged } from "./support";

test("profile images are normalized, private in Storage and stay hidden after replacement", async ({ page, request }) => {
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "br25-owner");
  const moderator = await createConfirmedUser(admin, "br25-staff");
  const username = owner.username!;
  const avatarPath = "/api/account/profile-image/avatar";
  const origin = new URL(e2eEnv.appUrl).origin;
  const bucket = admin.storage.from("profile-images");

  async function verifyVariants(urls: Record<string, string>, ratio: number) {
    for (const [size, url] of Object.entries(urls)) {
      const image = await request.get(url);
      expect(image.ok()).toBe(true);
      expect(image.headers()["cache-control"]).toContain("no-store");
      const metadata = await sharp(await image.body()).metadata();
      expect(metadata).toMatchObject({ format: "webp", width: Number(size), height: Number(size) / ratio });
      expect(metadata.exif).toBeUndefined();
    }
  }

  try {
    await setRolePrivileged(moderator.id, "staff");
    const ownerSession = anonymousClient();
    const staffSession = anonymousClient();
    expect((await ownerSession.auth.signInWithPassword(owner)).error).toBeNull();
    expect((await staffSession.auth.signInWithPassword(moderator)).error).toBeNull();
    expect((await ownerSession.rpc("update_my_profile_details", {
      target_bio: "Me gustan los clásicos.", target_city: "22014", target_instagram: "autos.mx",
    })).data).toBe(true);
    await page.goto("/login");
    await page.getByLabel("Correo").fill(owner.email);
    await page.getByLabel("Contraseña").fill(owner.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page).toHaveURL("/cuenta");

    const image = (width: number, height: number) => sharp({ create: {
      width, height, channels: 3, background: "#ec8340",
    }}).withExif({ IFD0: { Copyright: "Test metadata" } }).jpeg().toBuffer();
    const photo = await image(450, 450);
    const headers = { origin, "content-type": "application/octet-stream" };
    const upload = (path: string, data: Buffer) => page.request.put(path, { headers, data });
    expect((await request.put(avatarPath, { headers, data: photo })).status()).toBe(401);
    expect((await upload(avatarPath, Buffer.from("not an image"))).status()).toBe(400);
    const small = await upload(avatarPath, await image(128, 128));
    expect(await small.json()).toEqual({ ok: false, error: "IMAGE_TOO_SMALL" });
    expect((await upload(avatarPath, photo)).ok()).toBe(true);
    expect((await upload("/api/account/profile-image/cover", await image(2400, 800))).ok()).toBe(true);

    const read = () => anonymousClient().rpc("get_public_profile_details", { target_username: username });
    const visible = await read();
    expect(visible.error).toBeNull();
    expect(visible.data).toMatchObject({ bio: "Me gustan los clásicos.", city: { id: "22014" }, instagram: "autos.mx" });
    expect(Object.keys(visible.data.avatar)).toEqual(["96", "192", "400"]);
    expect(Object.keys(visible.data.cover)).toEqual(["1200", "2400"]);
    await verifyVariants(visible.data.avatar, 1);
    await verifyVariants(visible.data.cover, 3);
    const current = await admin.rpc("get_profile_media_version", { target_owner: owner.id, target_field: "avatar" });
    expect(current.error).toBeNull();
    const object = `${owner.id}/avatar/${current.data}/96.webp`;
    expect((await anonymousClient().storage.from("profile-images").download(object)).error).toBeTruthy();

    for (const field of ["avatar", "bio"]) {
      const moderation = await staffSession.rpc("moderate_profile_field", {
        target_username: username, target_field: field, target_hidden: true, target_reason: "Prueba de moderación",
      });
      expect(moderation.data).toBe("OK");
    }
    expect((await request.get(visible.data.avatar[96])).status()).toBe(404);
    expect((await upload(avatarPath, photo)).ok()).toBe(true);
    expect((await ownerSession.rpc("update_my_profile_details", {
      target_bio: "Bio reemplazada", target_city: null, target_instagram: null,
    })).data).toBe(true);
    const hidden = await read();
    expect(hidden.data).toMatchObject({ avatar: null, bio: null });
    expect((await anonymousClient().rpc("list_profile_moderation")).error).toBeTruthy();
    expect((await ownerSession.rpc("list_profile_moderation")).data).toEqual({ ok: false, code: "FORBIDDEN" });
    const queue = await staffSession.rpc("list_profile_moderation", { target_state: "hidden" });
    const items = queue.data?.data?.items;
    expect(items).toEqual(expect.arrayContaining([
      expect.objectContaining({ username, field: "bio", hidden: true, excerpt: "Bio reemplazada", reason: "Prueba de moderación" }),
      expect.objectContaining({ username, field: "avatar", hidden: true, imagePath: expect.stringMatching(/\/192\.webp$/) }),
    ]));
    const previewPath = items.find((item: { username: string; field: string }) => item.username === username && item.field === "avatar").imagePath;
    expect((await ownerSession.storage.from("profile-images").createSignedUrl(previewPath, 120)).error).toBeTruthy();
    const signed = await bucket.createSignedUrl(previewPath, 120);
    expect(signed.error).toBeNull();
    expect((await request.get(signed.data!.signedUrl)).status()).toBe(200);
    expect((await request.get(visible.data.avatar[96])).status()).toBe(404);
    expect((await staffSession.rpc("moderate_profile_field", {
      target_username: username, target_field: "avatar", target_hidden: false, target_reason: "Restauración",
    })).data).toBe("OK");
    expect((await request.get(visible.data.avatar[96])).status()).toBe(200);
  } finally {
    for (const kind of ["avatar", "cover"]) {
      const { data: subdirs } = await bucket.list(`${owner.id}/${kind}`);
      for (const { name } of subdirs ?? []) {
        const prefix = `${owner.id}/${kind}/${name}`;
        const { data: objects } = await bucket.list(prefix);
        if (objects?.length) await bucket.remove(objects.map(({ name: asset }) => `${prefix}/${asset}`));
      }
    }
    await deleteUsers(admin, [owner.id, moderator.id]);
  }
});

test("changing email waits for both links and retains any existing browser session", async ({ page }) => {
  test.skip(e2eEnv.target !== "local", "Email confirmation uses the isolated Mailpit inbox");
  const admin = adminClient();
  const owner = await createConfirmedUser(admin, "br25-email-owner");
  const other = await createConfirmedUser(admin, "br25-existing-session");
  const newEmail = owner.email.replace("@", "-new@");
  const client = anonymousClient();
  try {
    expect((await client.auth.signInWithPassword(owner)).error).toBeNull();
    expect((await client.auth.updateUser({ email: newEmail })).error).toBeNull();
    const options = { type: "email_change" as const, route: "/auth/confirm-email" };
    const [oldLink, newLink] = await Promise.all([mailpitLinkFor(owner.email, options), mailpitLinkFor(newEmail, options)]);
    expect(oldLink).not.toEqual(newLink);
    const crossSite = await page.request.post("/auth/confirm-email", {
      headers: { origin: "https://example.test", "sec-fetch-site": "cross-site" },
      form: { token_hash: new URL(newLink).searchParams.get("token_hash")! },
    });
    expect(crossSite.status()).toBe(400);
    await page.goto("/login");
    await page.getByLabel("Correo").fill(other.email);
    await page.getByLabel("Contraseña").fill(other.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page).toHaveURL("/cuenta");

    await page.goto(newLink);
    await expect(page.getByRole("button", { name: "Confirmar cambio de correo" })).toBeVisible();
    expect((await admin.auth.admin.getUserById(owner.id)).data.user?.email).toBe(owner.email);
    await page.getByRole("button", { name: "Confirmar cambio de correo" }).click();
    await expect(page.getByRole("heading", { name: "Primera confirmación recibida" })).toBeVisible();
    expect((await admin.auth.admin.getUserById(owner.id)).data.user?.email).toBe(owner.email);

    await page.goto(oldLink);
    await page.getByRole("button", { name: "Confirmar cambio de correo" }).click();
    await expect(page.getByRole("heading", { name: "Correo actualizado" })).toBeVisible();
    expect((await admin.auth.admin.getUserById(owner.id)).data.user?.email).toBe(newEmail);
    await page.goto("/cuenta");
    await expect(page.locator("dd").getByText(other.email, { exact: true })).toBeVisible();
    await page.goto(oldLink);
    await page.getByRole("button", { name: "Confirmar cambio de correo" }).click();
    await expect(page.getByRole("heading", { name: "Enlace inválido o vencido" })).toBeVisible();
  } finally {
    await deleteUsers(admin, [owner.id, other.id]);
  }
});
