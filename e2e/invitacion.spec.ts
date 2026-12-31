import { expect, test, type Browser, type Page } from "@playwright/test";
import pg from "pg";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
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
      variant: `Ejemplo ${runId}`, price_mxn: 285000, title: "ignorado", city: "Guadalajara",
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
    await staffPage.locator("input[name=nombre]").fill("Andrés");
    await staffPage.locator("input[name=auto]").fill("Porsche 924");
    await expect(staffPage.locator("select[name=vencimiento]")).toHaveValue("14");
    await staffPage.locator("input[name=messenger]").fill("m.me/andres.e2e");
    await staffPage.locator("input[name=telefono]").fill("+52 33 1234 5678");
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

    // Ejemplo: buscador por título (insertado ya publicado, sin folio: se asigna al enviar a revisión), solo publicados.
    await staffPage.locator("input[name=ejemplo]").fill(runId);
    await staffPage.getByRole("list", { name: "Anuncios publicados" }).getByRole("button", { name: new RegExp(runId) }).click();
    await expect(staffPage.getByRole("status").filter({ hasText: "Ejemplo:" })).toContainText(runId);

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
    await db.query("update seller_access_private.invites set issued_at=now()-interval '15 days', expires_at=now()-interval '1 day' where id=$1", [expired.data.data.id]);
    await page.goto(expired.data.data.link);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Esta invitación venció.");
    await page.getByRole("button", { name: "Pedir otra invitación" }).click();
    await expect(page.getByRole("status")).toHaveText("Listo, te avisamos cuando tengamos otra.");
    // Staff la ve como «Pidió otra», con «Reenviar».
    const renewal = await staffClient.rpc("list_invites", { target_offset: 0 });
    expect(renewal.data.data.items.find((item: { id: string }) => item.id === expired.data.data.id)).toMatchObject({ status: "Pidió otra" });
    const staffAgain = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: staffState });
    const staffAgainPage = await staffAgain.newPage();
    await staffAgainPage.goto("/staff/vendedores");
    const asked = staffAgainPage.locator(`li[data-invitacion-id='${expired.data.data.id}']`);
    await expect(asked).toHaveAttribute("data-estado", "Pidió otra");
    await expect(asked.getByRole("button", { name: "Reenviar" })).toBeVisible();
    // Ejemplo actual (get_invite_example_listing): el elegido antes.
    await expect(staffAgainPage.locator("[data-ejemplo-actual]")).toHaveAttribute("data-ejemplo-actual", example.data!.id);
    await staffAgainPage.screenshot({ path: `${CAPTURAS}/1440-staff-vendedores-pidio-otra.png`, fullPage: true });
    await staffAgain.close();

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
    // La tarjeta del vendedor existe para escritorio y móvil; a 390 se ve la de móvil.
    await expect(page.getByText(assigned, { exact: true }).locator("visible=true").first()).toBeVisible();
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

// Equipo fundador (solo superadmin), vendedor sin número e invitación sin auto: landings, «Nueva invitación» a 390,
// bienvenida EF. El canje EF da rol staff; nunca admin (un admin que lo intenta recibe FORBIDDEN y conserva su rol).
const SUPERADMIN_ID = "5d97d998-572b-4f8f-b057-7257278e32ee";

test("invitaciones: equipo fundador da staff (nunca admin); vendedor sin número; sin auto; Nueva invitación a 390", async ({ browser }) => {
  // Guarda: toca al superadmin real (id fijo). Solo contra una pila local; con cualquier otra URL falla antes de conectar.
  const local = (url: string) => ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
  if (!local(e2eEnv.supabaseUrl) || !local(e2eEnv.databaseUrl)) {
    throw new Error(`Prueba de superadmin solo en local; Supabase=${new URL(e2eEnv.supabaseUrl).hostname}, DB=${new URL(e2eEnv.databaseUrl).hostname}.`);
  }
  test.setTimeout(600_000);
  const admin = adminClient();
  const db = new pg.Client({ connectionString: e2eEnv.databaseUrl });
  await db.connect();
  const { rows: [settings] } = await db.query("select founder_limit, staff_founder_limit from seller_access_private.settings");
  await db.query("update seller_access_private.settings set founder_limit=1000, staff_founder_limit=1000");
  const rootPassword = `E2e-${randomUUID()}!`;
  const existing = (await admin.auth.admin.getUserById(SUPERADMIN_ID)).data.user;
  const root = existing
    ? (await admin.auth.admin.updateUserById(SUPERADMIN_ID, { password: rootPassword })).data.user!
    : (await admin.auth.admin.createUser({ id: SUPERADMIN_ID, email: `e2e-root-${runId}@example.test`, password: rootPassword, email_confirm: true, user_metadata: { username: "rodrigo" } })).data.user!;
  const { rows: [rootProfile] } = await db.query("select role from public.profiles where id=$1", [SUPERADMIN_ID]);
  const otherAdmin = await createConfirmedUser(admin, "inv3-admin");
  const member = await createConfirmedUser(admin, "inv3-equipo");
  const users = [otherAdmin.id, member.id];
  const setRole = async (id: string, role: string) => {
    await db.query("begin");
    await db.query("select set_config('app.role_change','allowed',true)");
    await db.query("update public.profiles set role=$1 where id=$2", [role, id]);
    await db.query("commit");
  };
  try {
    await setRolePrivileged(otherAdmin.id, "admin");
    await setRole(SUPERADMIN_ID, "superadmin");

    // ── «Nueva invitación» a 390 como superadmin: «Equipo fundador» visible y sin campo de auto.
    const rootContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const rootPage = await rootContext.newPage();
    await login(rootPage, root.email!, rootPassword);
    await rootPage.goto("/staff/vendedores");
    await rootPage.getByRole("radio", { name: "Equipo fundador" }).check();
    await expect(rootPage.locator("[data-asignado]")).toHaveText(/^Equipo fundador No\. \d{2}$/);
    const assigned = (await rootPage.locator("[data-asignado]").textContent())!;
    await expect(rootPage.locator("input[name=auto]")).toHaveCount(0);
    await rootPage.locator("input[name=nombre]").fill("Mariana");
    await rootPage.getByRole("button", { name: "Crear invitación" }).click();
    const share = rootPage.getByRole("region", { name: "Mensaje de invitación" });
    await expect(share).toBeVisible();
    const code = (await share.locator("[data-texto-mensaje]").textContent())!.match(/\/invitacion\/([0-9a-f]{48})/)![1];
    await rootPage.screenshot({ path: `${CAPTURAS}/390-staff-nueva.png`, fullPage: true });
    await rootPage.screenshot({ path: `${CAPTURAS}/390-staff-nueva-pantalla.png` });
    await rootContext.close();

    // ── Landings: EF, vendedor sin número, vendedor fundador sin auto.
    const rootClient = anonymousClient();
    expect((await rootClient.auth.signInWithPassword({ email: root.email!, password: rootPassword })).error).toBeNull();
    const seller = await rootClient.rpc("issue_invite", { target_type: "seller", car_label: "VW Caribe", invitee_name: "Pablo" });
    const noCar = await rootClient.rpc("issue_invite", { target_type: "seller_founder", invitee_name: "Inés" });
    expect(seller.data).toMatchObject({ ok: true });
    expect(noCar.data).toMatchObject({ ok: true });
    const anon = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await anon.newPage();
    await page.goto(`/invitacion/${code}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Te invitamos al equipo fundador de DRVN.");
    await expect(page.getByRole("img", { name: `EQUIPO · ${assigned.slice(-2)}` })).toBeVisible();
    await capture(browser, `/invitacion/${code}`, "ef-valida");
    await page.goto(`/invitacion/${seller.data.data.code}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tu VW Caribe merece algo mejor que un post.");
    await expect(page.getByText("Invitación · Vendedor", { exact: true })).toBeVisible();
    await expect(page.getByRole("img", { name: /FUNDADOR|EQUIPO/ })).toHaveCount(0);
    await capture(browser, `/invitacion/${seller.data.data.code}`, "v-valida");
    await page.goto(`/invitacion/${noCar.data.data.code}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tu auto merece algo mejor que un post.");
    await capture(browser, `/invitacion/${noCar.data.data.code}`, "vf-sin-auto");
    await anon.close();

    // ── Un admin no puede canjear EF: FORBIDDEN, sigue admin y el código sigue válido.
    const adminUser = anonymousClient();
    expect((await adminUser.auth.signInWithPassword({ email: otherAdmin.email, password: otherAdmin.password })).error).toBeNull();
    expect((await adminUser.rpc("redeem_seller_invite", { target_code: code })).data).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect((await db.query("select role from public.profiles where id=$1", [otherAdmin.id])).rows[0].role).toBe("admin");
    expect((await anonymousClient().rpc("get_invite_preview", { code })).data).toMatchObject({ status: "valid" });

    // ── Canje EF por un usuario normal: bienvenida al equipo y rol staff (no admin).
    const memberContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const memberPage = await memberContext.newPage();
    await login(memberPage, member.email, member.password);
    await memberPage.goto(`/invitacion/${code}/bienvenida`);
    await expect(memberPage.getByRole("heading", { level: 1 })).toHaveText(`Bienvenido al equipo fundador, No. ${assigned.slice(-2)}.`);
    await expect(memberPage.getByRole("link", { name: "Ir al panel" })).toHaveAttribute("href", "/staff");
    expect((await db.query("select role from public.profiles where id=$1", [member.id])).rows[0].role).toBe("staff");
    await capture(browser, `/invitacion/${code}/bienvenida`, "bienvenida-ef", await memberContext.storageState());
    await memberContext.close();
  } finally {
    await db.query("update seller_access_private.settings set founder_limit=$1, staff_founder_limit=$2", [settings.founder_limit, settings.staff_founder_limit]);
    // Regresa al superadmin a su rol previo (o lo borra si lo creó esta prueba) antes de quitar al otro admin.
    if (existing) await setRole(SUPERADMIN_ID, rootProfile?.role ?? "user").catch(() => undefined);
    else { await setRole(SUPERADMIN_ID, "user").catch(() => undefined); await admin.auth.admin.deleteUser(SUPERADMIN_ID).catch(() => undefined); }
    await db.end();
    await deleteUsers(admin, users);
  }
});

// Confirmar el correo en otro navegador (sin el verificador PKCE): pide entrar y, al hacerlo, canjea con el mismo código.
// Postular con municipio: apply_to_sell guarda la clave INEGI y la ciudad oficial.
test("invitaciones: confirmar en otro navegador conserva el código; postulación con municipio", async ({ browser }) => {
  test.setTimeout(600_000);
  const admin = adminClient();
  const db = new pg.Client({ connectionString: e2eEnv.databaseUrl });
  await db.connect();
  const { rows: [settings] } = await db.query("select founder_limit, enabled from seller_access_private.settings");
  await db.query("update seller_access_private.settings set founder_limit=1000");
  const staff = await createConfirmedUser(admin, "inv2-staff");
  const applicant = await createConfirmedUser(admin, "inv2-postula");
  const users = [staff.id, applicant.id];
  const email = `e2e-inv-otro-${runId}@example.test`;
  const username = `io${randomUUID().replaceAll("-", "").slice(0, 12)}`;
  const password = `E2e-${randomUUID()}!`;
  try {
    await setRolePrivileged(staff.id, "admin");
    const staffClient = anonymousClient();
    expect((await staffClient.auth.signInWithPassword({ email: staff.email, password: staff.password })).error).toBeNull();
    const issued = await staffClient.rpc("issue_invite", { target_type: "seller_founder", car_label: "BMW E30", invitee_name: "Sofía" });
    expect(issued.data).toMatchObject({ ok: true });
    const code: string = issued.data.data.code;
    const number = String(issued.data.data.founderNumber).padStart(2, "0");

    // Navegador A: acepta y se registra.
    const first = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const a = await first.newPage();
    await a.goto(`/invitacion/${code}`);
    await a.getByRole("link", { name: "Aceptar invitación" }).click();
    await a.getByLabel("Correo").fill(email);
    await a.locator("input[name=username]").fill(username);
    await a.getByLabel("Contraseña", { exact: true }).fill(password);
    await a.getByLabel("Repetir contraseña").fill(password);
    await a.getByRole("button", { name: "Registrarme" }).click();
    await expect(a).toHaveURL(/\/login\?registered=1&next=/);
    const created = (await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })).data.users.find((user) => user.email === email)!;
    users.push(created.id);
    const link = await mailpitLinkFor(email, { type: "signup" });
    // El link de confirmación lleva el regreso a la invitación en redirect_to.
    expect(new URL(new URL(link).searchParams.get("redirect_to")!).searchParams.get("next")).toBe(`/invitacion/${code}/bienvenida`);
    await first.close();

    // Navegador B (sin cookies): confirma, entra y canjea.
    const second = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const b = await second.newPage();
    await b.goto(link);
    await expect(b).toHaveURL(new RegExp(`/login\\?error=confirmation&next=${encodeURIComponent(`/invitacion/${code}/bienvenida`).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`), { timeout: 60_000 });
    await expect(b.getByRole("status")).toHaveText("Entra con tu correo y contraseña para continuar.");
    await b.screenshot({ path: `${CAPTURAS}/390-otro-navegador-login.png`, fullPage: true });
    await b.getByLabel("Correo").fill(email);
    await b.getByLabel("Contraseña").fill(password);
    await b.getByRole("button", { name: "Ingresar" }).click();
    await expect(b).toHaveURL(new RegExp(`/invitacion/${code}/bienvenida$`));
    await expect(b.getByRole("heading", { level: 1 })).toHaveText(`Bienvenido, vendedor fundador No. ${number}.`);
    await second.close();

    // Postular con municipio (cuenta sin acceso de vendedor).
    await db.query("update seller_access_private.settings set enabled=true");
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await login(page, applicant.email, applicant.password);
    await page.goto("/vender");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Por ahora publicamos por invitación.");
    await page.screenshot({ path: `${CAPTURAS}/390-vender.png`, fullPage: true });
    await page.getByRole("link", { name: "Postula tu auto" }).click();
    await expect(page).toHaveURL(/\/vender\/solicitud$/);
    await page.locator("input[name=brand]").fill("Datsun");
    await page.locator("input[name=model]").fill("240Z");
    await page.locator("input[name=year]").fill("1972");
    await page.getByLabel("Municipio").fill("Saltillo");
    await page.getByRole("option", { name: /^Saltillo/ }).first().click();
    const image = Buffer.from((await readFile(join(process.cwd(), "e2e", "fixtures", "pixel.png.base64"), "utf8")).trim(), "base64");
    const big = await sharp(image).resize(400, 300).png().toBuffer();
    await page.locator("input[name=photo]").setInputFiles({ name: "auto.png", mimeType: "image/png", buffer: big });
    await page.locator("textarea[name=description]").fill("Restaurado con piezas originales, motor L24 y papeles al día.");
    await page.screenshot({ path: `${CAPTURAS}/390-postula-municipio.png`, fullPage: true });
    await page.getByRole("button", { name: "Enviar solicitud" }).click();
    await expect.poll(async () => (await db.query("select municipality_id, city from seller_access_private.applications where user_id=$1", [applicant.id])).rows[0] ?? null, { timeout: 30_000 })
      .toMatchObject({ municipality_id: "05030", city: expect.stringContaining("Saltillo") });
    await context.close();
  } finally {
    await db.query("update seller_access_private.settings set founder_limit=$1, enabled=$2", [settings.founder_limit, settings.enabled]);
    await db.query("delete from seller_access_private.applications where user_id=$1", [applicant.id]).catch(() => undefined);
    await db.end();
    await deleteUsers(admin, users);
  }
});
