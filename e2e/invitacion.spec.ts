import { expect, test, type Browser, type Page } from "@playwright/test";
import pg from "pg";
import { randomBytes, randomUUID } from "node:crypto";
import { adminClient, anonymousClient, createConfirmedUser, deleteUsers, e2eEnv, mailpitLinkFor, runId, setRolePrivileged } from "./support";

// BR-36: invitaciones de fundadores. Corre con NEXT_PUBLIC_FEATURE_ACCESO=1 (la landing vive detrás del programa).
test.describe.configure({ mode: "serial" });

const CAPTURAS = "docs/design/capturas/invitacion";
const WIDTHS = [390, 1440] as const;

async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

async function capture(browser: Browser, path: string, name: string, storage?: Awaited<ReturnType<import("@playwright/test").BrowserContext["storageState"]>>) {
  for (const width of WIDTHS) {
    const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, storageState: storage });
    const page = await context.newPage();
    await page.goto(path);
    await page.screenshot({ path: `${CAPTURAS}/${width}-${name}.png`, fullPage: true });
    if (width === 390) await page.screenshot({ path: `${CAPTURAS}/390-${name}-pantalla.png` });
    await context.close();
  }
}

test("invitaciones: staff crea, copia, reenvía y revoca; 4 estados; aceptación sin sesión; canje idempotente; placa", async ({ browser }) => {
  test.setTimeout(600_000);
  const admin = adminClient();
  const db = new pg.Client({ connectionString: e2eEnv.databaseUrl });
  await db.connect();
  const { rows: [settings] } = await db.query("select founder_limit from seller_access_private.settings");
  await db.query("update seller_access_private.settings set founder_limit=1000");
  const staff = await createConfirmedUser(admin, "inv-staff");
  const owner = await createConfirmedUser(admin, "inv-ejemplo");
  const users = [staff.id, owner.id];
  const listings: string[] = [];
  const email = `e2e-inv-nuevo-${runId}@example.test`;
  const username = `inv${randomUUID().replaceAll("-", "").slice(0, 12)}`;
  const password = `E2e-${randomUUID()}!`;

  try {
    await setRolePrivileged(staff.id, "admin");
    const staffClient = anonymousClient();
    expect((await staffClient.auth.signInWithPassword({ email: staff.email, password: staff.password })).error).toBeNull();
    const model = (await admin.from("models").select("id,brand_id").eq("active", true).limit(1).single()).data!;

    // Anuncio de ejemplo (publicado, sin «Tst»).
    const example = await admin.from("listings").insert({
      owner_id: owner.id, status: "published", published_at: new Date().toISOString(), year: 1982, brand_id: model.brand_id, model_id: model.id,
      variant: "Ejemplo invitación", price_mxn: 285000, title: `Ejemplo invitación ${runId}`, city: "Guadalajara",
    }).select("id,folio").single();
    expect(example.error).toBeNull();
    listings.push(example.data!.id);

    // ── Staff: nueva invitación, copiar, WhatsApp, anuncio de ejemplo, reenviar y revocar.
    const staffContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
    const staffPage = await staffContext.newPage();
    await login(staffPage, staff.email, staff.password);
    await staffPage.goto("/staff/vendedores");
    // Admin (no superadmin) no ve «Equipo fundador».
    await expect(staffPage.getByRole("radio", { name: "Equipo fundador" })).toHaveCount(0);
    await staffPage.getByRole("radio", { name: "Vendedor fundador" }).check();
    await expect(staffPage.locator("[data-asignado]")).toHaveText(/^Vendedor fundador No\. \d{2}$/);
    const assigned = (await staffPage.locator("[data-asignado]").textContent())!;
    await staffPage.getByLabel("Nombre").fill("Andrés");
    await staffPage.getByLabel("Auto").fill("Porsche 924");
    await expect(staffPage.getByLabel("Vencimiento")).toHaveValue("14");
    await staffPage.getByLabel("Messenger").fill("m.me/andres.e2e");
    await staffPage.getByLabel("Teléfono").fill("+52 33 1234 5678");
    await staffPage.getByRole("button", { name: "Crear invitación" }).click();
    const share = staffPage.getByRole("region", { name: "Mensaje de invitación" });
    await expect(share).toBeVisible();
    const message = (await share.locator("[data-texto-mensaje]").textContent())!;
    expect(message).toContain("Hola Andrés, somos el Equipo DRVN.");
    expect(message).toContain("tu Porsche 924");
    expect(message).toContain(`vendedor fundador No. ${assigned.slice(-2)}`);
    const link = message.match(/https?:\/\/\S+\/invitacion\/[0-9a-f]{48}/)![0];
    const code = link.split("/").pop()!;
    await share.getByRole("button", { name: "Copiar mensaje" }).click();
    expect(await staffPage.evaluate(() => navigator.clipboard.readText())).toBe(message);
    await expect(share.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/523312345678\?text=/);
    await expect(share.getByRole("link", { name: "Abrir Messenger" })).toHaveAttribute("href", "https://m.me/andres.e2e");
    await staffPage.screenshot({ path: `${CAPTURAS}/1440-staff-nueva.png`, fullPage: true });

    // Ejemplo: buscador por folio, solo publicados.
    await staffPage.getByLabel("Buscar anuncio publicado").fill(example.data!.folio!.replace("DRVN-", ""));
    await staffPage.getByRole("list", { name: "Anuncios publicados" }).getByRole("button", { name: new RegExp(example.data!.folio!) }).click();
    await expect(staffPage.getByRole("status").filter({ hasText: "Ejemplo:" })).toContainText(example.data!.folio!);

    // Reenviar: vuelve a generar el mensaje con el mismo link. Revocar: otra invitación pasa a «revocada».
    const other = await staffClient.rpc("issue_invite", { target_type: "seller", car_label: "VW Caribe", invitee_name: "Pablo" });
    expect(other.data).toMatchObject({ ok: true });
    await staffPage.reload();
    const row = staffPage.locator("li[data-invitacion-id]").filter({ hasText: "Andrés" }).first();
    await row.getByRole("button", { name: "Reenviar" }).click();
    await expect(row.locator("[data-texto-mensaje]")).toContainText(link);
    await expect(row.getByRole("button", { name: "Copiar mensaje" })).toBeVisible();
    const pablo = staffPage.locator(`li[data-invitacion-id='${other.data.data.id}']`);
    await pablo.getByRole("button", { name: "Revocar" }).click();
    await expect(pablo).toHaveAttribute("data-estado", "revocada");
    await staffPage.screenshot({ path: `${CAPTURAS}/1440-staff-lista.png`, fullPage: true });
    await staffPage.setViewportSize({ width: 390, height: 844 });
    await staffPage.screenshot({ path: `${CAPTURAS}/390-staff-lista.png`, fullPage: true });
    const staffState = await staffContext.storageState();
    await staffContext.close();

    // ── Estados: inválida, vencida, válida.
    const anon = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await anon.newPage();
    await page.goto(`/invitacion/${randomBytes(24).toString("hex")}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("No encontramos esta invitación.");
    await expect(page.getByRole("link", { name: "Postula tu auto" })).toHaveAttribute("href", "/vender");
    const expired = await staffClient.rpc("issue_invite", { target_type: "seller_founder", car_label: "Datsun 240Z", invitee_name: "Lucía" });
    await db.query("update seller_access_private.invites set expires_at=now()-interval '1 day' where id=$1", [expired.data.data.id]);
    await page.goto(expired.data.data.link);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Esta invitación venció.");
    await page.getByRole("button", { name: "Pedir otra invitación" }).click();
    await expect(page.getByRole("status")).toContainText("Te escribimos");

    await page.goto(`/invitacion/${code}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tu Porsche 924 merece algo mejor que un post.");
    await expect(page.getByText(`Invitación · ${assigned}`)).toBeVisible();
    await expect(page.getByRole("img", { name: `FUNDADOR · ${assigned.slice(-2)}` })).toBeVisible();
    await expect(page.locator(`[data-ejemplo='${example.data!.id}']`)).toBeVisible();
    // Solo logo: sin buscador, header ni barra inferior del sitio; sin cursiva con serifa.
    await expect(page.getByRole("searchbox")).toHaveCount(0);
    await expect(page.locator("main .acento-serif")).toHaveCount(0);
    await capture(browser, `/invitacion/${expired.data.data.link.split("/").pop()}`, "vf-vencida");
    await capture(browser, `/invitacion/${randomBytes(24).toString("hex")}`, "vf-invalida");
    await capture(browser, `/invitacion/${code}`, "vf-valida");

    // ── Aceptación sin sesión: registro → correo → vuelve con el código y canjea solo.
    await page.getByRole("link", { name: "Aceptar invitación" }).click();
    await expect(page).toHaveURL(new RegExp(`/registro\\?next=${encodeURIComponent(`/invitacion/${code}/bienvenida`).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
    await page.getByLabel("Correo").fill(email);
    await page.locator("input[name=username]").fill(username);
    await page.getByLabel("Contraseña", { exact: true }).fill(password);
    await page.getByLabel("Repetir contraseña").fill(password);
    await page.getByRole("button", { name: "Registrarme" }).click();
    await expect(page).toHaveURL(/\/login\?registered=1&next=/);
    const created = (await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })).data.users.find((user) => user.email === email)!;
    users.push(created.id);
    await page.goto(await mailpitLinkFor(email, { type: "signup" }));
    await expect(page).toHaveURL(new RegExp(`/invitacion/${code}/bienvenida$`), { timeout: 60_000 });
    const welcome = `Bienvenido, vendedor fundador No. ${assigned.slice(-2)}.`;
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(welcome);
    await expect(page.getByRole("link", { name: "Publicar mi auto" })).toBeVisible();
    await capture(browser, `/invitacion/${code}/bienvenida`, "bienvenida-vf", await anon.storageState());

    // Idempotente: recargar la bienvenida y canjear otra vez no repite nada ni falla.
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(welcome);
    const invitee = anonymousClient();
    expect((await invitee.auth.signInWithPassword({ email, password })).error).toBeNull();
    expect((await invitee.rpc("redeem_seller_invite", { target_code: code })).data).toMatchObject({ ok: true });
    const founders = await db.query("select count(*)::int as n from seller_access_private.founders where user_id=$1", [created.id]);
    expect(founders.rows[0].n).toBe(1);

    // Ya usada: su dueño con sesión vs. otra persona.
    await page.goto(`/invitacion/${code}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Ya eres ${assigned.replace(/^V/, "v")}.`);
    await capture(browser, `/invitacion/${code}`, "vf-usada-dueno", await anon.storageState());
    const stranger = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const strangerPage = await stranger.newPage();
    await strangerPage.goto(`/invitacion/${code}`);
    await expect(strangerPage.getByRole("heading", { level: 1 })).toHaveText("Esta invitación ya se usó.");
    await stranger.close();
    await capture(browser, `/invitacion/${code}`, "vf-usada");

    // ── Placa: perfil y ficha de sus anuncios.
    const own = await admin.from("listings").insert({
      owner_id: created.id, status: "published", published_at: new Date().toISOString(), year: 1983, brand_id: model.brand_id, model_id: model.id,
      variant: "Fundador", price_mxn: 310000, title: "ignorado",
    }).select("id").single();
    expect(own.error).toBeNull();
    listings.push(own.data!.id);
    await page.goto(`/u/${username}`);
    await expect(page.getByText(assigned, { exact: true }).first()).toBeVisible();
    await capture(browser, `/u/${username}`, "perfil");
    await page.goto(`/autos/${own.data!.id}`);
    await expect(page.getByText(assigned, { exact: true }).first()).toBeVisible();
    await capture(browser, `/autos/${own.data!.id}`, "ficha");
    await anon.close();

    // Capturas restantes: staff (390) y /vender sin sesión.
    await capture(browser, "/staff/vendedores", "staff-vendedores", staffState);
    await capture(browser, "/vender", "vender");
  } finally {
    if (listings.length) await admin.from("listings").delete().in("id", listings);
    await db.query("update seller_access_private.settings set founder_limit=$1", [settings.founder_limit]);
    await db.end();
    await deleteUsers(admin, users);
  }
});
