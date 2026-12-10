import { expect, test, type Page } from "@playwright/test";
import { adminClient, createConfirmedUser, deleteUsers } from "./support";

const CAPTURAS = "docs/design/capturas/inicio-recientes";
const cards = (page: Page) => page.locator("[data-recientes] ul > li[data-listing-id]");
const toSection = (page: Page, offset: number) => page.evaluate((delta) =>
  window.scrollTo(0, document.querySelector("[data-recientes]")!.getBoundingClientRect().top + scrollY + delta), offset);
const headerHeight = (page: Page) => page.locator("body > header").first().evaluate((node) => Math.round(node.getBoundingClientRect().height));

// 30 publicados con año, precio y tipo variados; de dos en dos comparten published_at para probar el desempate
// del cursor (published_at DESC, id DESC). 12 al inicio, 12 + 12 con scroll, luego «No hay más autos».
type Row = { id: string; year: number; price_mxn: number; body_style: string };
test.describe("inicio: Recién publicados", () => {
  let cleanup: () => Promise<void>;
  let rows: Row[] = [];
  test.beforeAll(async () => {
    const admin = adminClient();
    const owner = await createConfirmedUser(admin, "home-recientes");
    const model = (await admin.from("models").select("id,brand_id").eq("active", true).limit(1).single()).data!;
    const now = Date.now();
    const inserted = await admin.from("listings").insert(Array.from({ length: 30 }, (_, i) => ({
      owner_id: owner.id, status: "published", published_at: new Date(now - Math.floor(i / 2) * 60_000).toISOString(), is_featured: false,
      year: 1980 + i, brand_id: model.brand_id, model_id: model.id, variant: `Reciente ${i}`, price_mxn: 300_000 + i * 50_000, title: "ignorado",
      body_style: ["Pickup", "Sedán", "Coupé"][i % 3],
    }))).select("id,year,price_mxn,body_style");
    expect(inserted.error).toBeNull();
    rows = inserted.data as Row[];
    cleanup = async () => {
      await admin.from("listings").delete().in("id", rows.map((row) => row.id));
      await deleteUsers(admin, [owner.id]);
    };
  });
  test.afterAll(async () => { await cleanup?.(); });

  test("móvil 390: cursor sin repetidos, hoja con rangos libres, varios tipos y total real", async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto("/");
    const section = page.getByRole("region", { name: "Recién publicados" });
    await expect(cards(page)).toHaveCount(12);
    await expect(section.getByRole("toolbar")).toBeHidden();
    const base = await headerHeight(page);

    await toSection(page, -300);
    await expect(page.locator("[data-filtros-header]")).toHaveCount(0);
    await page.screenshot({ path: `${CAPTURAS}/390-reposo.png` });

    // Scroll infinito por cursor hasta el final: sin repetidos y sin saltarse ninguno de los 30 (con empates de fecha).
    await expect(async () => {
      await page.locator("[data-recientes] [aria-hidden='true'].h-px").scrollIntoViewIfNeeded();
      await expect(section.getByRole("status")).toHaveText("No hay más autos", { timeout: 2_000 });
    }).toPass({ timeout: 60_000 });
    const ids = await cards(page).evaluateAll((items) => items.map((item) => item.getAttribute("data-listing-id")));
    expect(new Set(ids).size).toBe(ids.length);
    expect(rows.every((row) => ids.includes(row.id))).toBe(true);
    // Orden de los nuestros: published_at DESC, id DESC.
    const ours = ids.filter((id) => rows.some((row) => row.id === id));
    const expected = [...rows].map((row, i) => ({ ...row, at: Math.floor(i / 2) })).sort((x, y) => x.at - y.at || (x.id < y.id ? 1 : -1)).map((row) => row.id);
    expect(ours).toEqual(expected);

    // Al hacer scroll: botón compacto junto al buscador, sin segunda fila.
    await toSection(page, 600);
    const compact = page.locator("body > header [data-header-filtros-compacto]").getByRole("button", { name: "Filtros" });
    await expect(compact).toBeVisible();
    await expect.poll(() => headerHeight(page)).toBe(base);
    await page.screenshot({ path: `${CAPTURAS}/390-header-compacto.png` });

    // Hoja: Año y Precio libres, Tipo múltiple, Ciudad.
    await compact.click();
    const sheet = page.getByRole("dialog", { name: "Filtros" });
    await expect(sheet.getByRole("group", { name: "Tipo" })).toBeVisible();
    await expect(sheet.getByRole("group", { name: "Ubicación" })).toBeVisible();
    await sheet.getByRole("button", { name: "Pickup" }).click();
    await sheet.getByRole("button", { name: "Coupé" }).click();
    // Año 1990–2007: 1950 + 4 saltos de 10; 2027 − 2 saltos − 0..; se mueve de 1 en 1 con flechas.
    const yearMax = new Date().getFullYear() + 1; // YEAR_SCALE.last
    await sheet.getByRole("slider", { name: "Año: mínimo" }).focus();
    for (let i = 0; i < 4; i++) await page.keyboard.press("PageUp");
    await sheet.getByRole("slider", { name: "Año: máximo" }).focus();
    await page.keyboard.press("End");
    for (let i = 0; i < yearMax - 2007; i++) await page.keyboard.press("ArrowLeft");
    // Precio desde $300,000 (pasos de $10 mil) y hasta $1,250,000 (pasos de $50 mil).
    await sheet.getByRole("slider", { name: "Precio: mínimo" }).focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("PageUp");
    await sheet.getByRole("slider", { name: "Precio: máximo" }).focus();
    await page.keyboard.press("End");
    for (let i = 0; i < 32 + 15; i++) await page.keyboard.press("ArrowLeft");
    await expect(sheet.getByText("1990–2007")).toBeVisible();
    await expect(sheet.getByText("$300,000–$1,250,000")).toBeVisible();

    // «Ver N autos» = total real de get_marketplace_total con los mismos filtros (debounce: primero «Contando…»).
    const filters = { year_min: 1990, year_max: 2007, price_min: 300_000, price_max: 1_250_000, style: ["pickup", "coupé"] };
    const real = await adminClient().rpc("get_marketplace_total", { filters });
    expect(real.error).toBeNull();
    const total = real.data as number;
    const mine = rows.filter((row) => row.year >= 1990 && row.year <= 2007 && row.price_mxn >= 300_000 && row.price_mxn <= 1_250_000 && row.body_style !== "Sedán");
    expect(total).toBeGreaterThanOrEqual(mine.length);
    const verAutos = sheet.getByRole("button", { name: /^Ver \d+ autos?$/ });
    await expect(verAutos).toHaveText(`Ver ${total} ${total === 1 ? "auto" : "autos"}`);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${CAPTURAS}/390-hoja-rangos-libres.png` });
    await verAutos.click();
    await expect(section.getByRole("status")).toHaveText("No hay más autos", { timeout: 15_000 });
    const filtered = await cards(page).evaluateAll((items) => items.map((item) => item.getAttribute("data-listing-id")));
    expect(filtered).toHaveLength(total);
    expect(mine.every((row) => filtered.includes(row.id))).toBe(true);
    expect(rows.filter((row) => !mine.includes(row)).some((row) => filtered.includes(row.id))).toBe(false);

    // «Ver todo en Explorar» lleva rangos y tipos; Explorar da el mismo total.
    const href = "/autos?estilo=Pickup%2CCoup%C3%A9&anio_min=1990&anio_max=2007&precio_min=300000&precio_max=1250000";
    await expect(section.getByRole("link", { name: "Ver todo en Explorar" })).toHaveAttribute("href", href);

    // «Filtros · 3» en la sección; la hoja reabre con el borrador aplicado.
    await toSection(page, -300);
    const full = section.getByRole("button", { name: "Filtros, 3 activos" });
    await expect(full).toHaveText("Filtros · 3");
    await full.click();
    await expect(sheet.getByRole("button", { name: "Coupé" })).toHaveAttribute("aria-pressed", "true");
    await expect(sheet.getByRole("button", { name: /^Ver \d+ autos?$/ })).toHaveText(`Ver ${total} ${total === 1 ? "auto" : "autos"}`);
    await sheet.getByRole("button", { name: "Limpiar" }).click();
    await sheet.getByRole("button", { name: /^Ver \d+ autos?$/ }).click();
    await expect(cards(page)).toHaveCount(12);

    await page.goto(href);
    await expect(page.getByText(`${total} ${total === 1 ? "auto" : "autos"}`, { exact: true }).first()).toBeVisible();
    const chips = page.getByRole("list", { name: "Filtros activos" });
    for (const chip of ["Pickup", "Coupé", "1990–2007", "$300,000–$1,250,000"]) await expect(chips.getByText(chip, { exact: true })).toBeVisible();

    // Al salir de la sección, el botón compacto se va.
    await page.goto("/");
    await expect(page.locator("[data-filtros-header]")).toHaveCount(0);
  });

  for (const width of [1280, 1440]) {
    test(`escritorio ${width}: valores largos recortados a 180 px con title y valor completo en el panel`, async ({ page }) => {
      test.setTimeout(240_000);
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      const section = page.getByRole("region", { name: "Recién publicados" });
      await expect(cards(page)).toHaveCount(12);
      await toSection(page, -300);

      // Ciudad: San Pedro Garza García, radio 50 km (BR-23).
      await section.getByRole("button", { name: "Ciudad" }).click();
      const ciudad = page.getByRole("dialog", { name: "Ciudad" });
      await ciudad.getByRole("combobox", { name: "Municipio" }).fill("San Pedro Garza");
      await ciudad.getByRole("option", { name: /San Pedro Garza García/ }).first().click();
      await ciudad.getByRole("button", { name: "Aplicar" }).click();

      // Precio libre $1,000,000–$2,000,000: 50 pasos de $10 mil + 10 de $50 mil; el máximo baja 32 pasos de $250 mil… y de $50 mil.
      await section.getByRole("button", { name: "Precio" }).click();
      const precio = page.getByRole("dialog", { name: "Precio" });
      await precio.getByRole("slider", { name: "Precio: mínimo" }).focus();
      for (let i = 0; i < 6; i++) await page.keyboard.press("PageUp");
      await precio.getByRole("slider", { name: "Precio: máximo" }).focus();
      await page.keyboard.press("End");
      for (let i = 0; i < 32; i++) await page.keyboard.press("ArrowLeft");
      await precio.getByRole("button", { name: "Aplicar" }).click();

      // Tipo múltiple: la píldora resume «Coupé +2».
      await section.getByRole("button", { name: "Tipo" }).click();
      const tipo = page.getByRole("dialog", { name: "Tipo" });
      for (const style of ["Coupé", "Sedán", "Pickup"]) await tipo.getByRole("button", { name: style }).click();
      await tipo.getByRole("button", { name: "Aplicar" }).click();
      await expect(section.getByRole("button", { name: "Tipo: Coupé +2" })).toBeVisible();

      for (const [name, value] of [["Ciudad", "San Pedro Garza García · 50 km"], ["Precio", "$1,000,000–$2,000,000"]] as const) {
        const pill = section.getByRole("button", { name: `${name}: ${value}` });
        await expect(pill).toHaveAttribute("title", value);
        const box = await pill.locator("span.truncate").evaluate((node) => ({ width: node.getBoundingClientRect().width, scroll: node.scrollWidth, client: node.clientWidth }));
        expect(box.width).toBeLessThanOrEqual(180);
        if (name === "Ciudad") expect(box.scroll).toBeGreaterThan(box.client); // Recortado con «…».
      }
      await page.screenshot({ path: `${CAPTURAS}/${width}-valores-largos.png` });

      // El panel muestra el valor completo.
      await section.getByRole("button", { name: "Ciudad: San Pedro Garza García · 50 km" }).click();
      await expect(page.getByRole("dialog", { name: "Ciudad" }).getByText("San Pedro Garza García · 50 km")).toBeVisible();
      await page.keyboard.press("Escape");

      // Acople al header de escritorio: misma altura, a la derecha del buscador.
      const base = await headerHeight(page);
      await toSection(page, 400);
      await expect(page.locator("body > header [data-filtros-header][data-visible] [role='toolbar']")).toBeVisible();
      await expect.poll(() => headerHeight(page)).toBe(base);
      await page.screenshot({ path: `${CAPTURAS}/${width}-header-filtros.png` });

      await page.getByRole("button", { name: "Limpiar" }).click();
      await expect(cards(page)).toHaveCount(12);
    });
  }

  // Caso de Rodrigo: Coupé, $400 mil–$1.5 M, cualquier año, Monterrey 50 km. No deben salir autos de Guadalajara,
  // Puebla ni Querétaro y «Ver N autos» debe coincidir con get_marketplace_total y con la lista.
  test("móvil 390: Ciudad Monterrey 50 km excluye Guadalajara, Puebla y Querétaro y el total coincide", async ({ page }) => {
    test.setTimeout(240_000);
    const admin = adminClient();
    const owner = await createConfirmedUser(admin, "home-recientes-ciudad");
    const model = (await admin.from("models").select("id,brand_id").eq("active", true).limit(1).single()).data!;
    const places = [
      { municipality_id: "19039", city: "Monterrey", state_region: "Nuevo León" },
      { municipality_id: "14039", city: "Guadalajara", state_region: "Jalisco" },
      { municipality_id: "21114", city: "Puebla", state_region: "Puebla" },
      { municipality_id: "22014", city: "Querétaro", state_region: "Querétaro" },
    ];
    const inserted = await admin.from("listings").insert(places.map((place, i) => ({
      ...place, owner_id: owner.id, status: "published", published_at: new Date(Date.now() + 60_000 + i * 1000).toISOString(), is_featured: false,
      year: 1992, brand_id: model.brand_id, model_id: model.id, variant: `Ciudad ${place.city}`, price_mxn: 800_000, title: "ignorado", body_style: "Coupé",
    }))).select("id,city");
    expect(inserted.error).toBeNull();
    const monterrey = inserted.data!.filter((row) => row.city === "Monterrey").map((row) => row.id);
    const lejos = inserted.data!.filter((row) => row.city !== "Monterrey").map((row) => row.id);
    try {
      await page.setViewportSize({ width: 390, height: 900 });
      await page.goto("/");
      const section = page.getByRole("region", { name: "Recién publicados" });
      await expect(cards(page)).toHaveCount(12);
      await toSection(page, -300);
      await section.getByRole("button", { name: "Filtros" }).click();
      const sheet = page.getByRole("dialog", { name: "Filtros" });
      await sheet.getByRole("button", { name: "Coupé" }).click();
      // $400 mil (40 pasos de $10 mil) a $1,500,000 (índice 70).
      await sheet.getByRole("slider", { name: "Precio: mínimo" }).focus();
      for (let i = 0; i < 4; i++) await page.keyboard.press("PageUp");
      await sheet.getByRole("slider", { name: "Precio: máximo" }).focus();
      await page.keyboard.press("End");
      for (let i = 0; i < 42; i++) await page.keyboard.press("ArrowLeft");
      await expect(sheet.getByText("$400,000–$1,500,000")).toBeVisible();
      await sheet.getByRole("combobox", { name: "Municipio" }).fill("Monterrey");
      await sheet.getByRole("option", { name: /^Monterrey/ }).first().click();
      await expect(sheet.getByRole("radio", { name: "50 km", exact: true })).toHaveAttribute("aria-checked", "true");

      const real = await admin.rpc("get_marketplace_total", {
        filters: { style: "coupé", price_min: 400_000, price_max: 1_500_000, location: { municipalityId: "19039", radiusKm: 50 } },
      });
      expect(real.error).toBeNull();
      const total = real.data as number;
      const verAutos = sheet.getByRole("button", { name: /^Ver \d+ autos?$/ });
      await expect(verAutos).toHaveText(`Ver ${total} ${total === 1 ? "auto" : "autos"}`);
      await verAutos.click();
      await expect(section.getByRole("status")).toHaveText("No hay más autos", { timeout: 15_000 });
      const shown = await cards(page).evaluateAll((items) => items.map((item) => item.getAttribute("data-listing-id")));
      expect(shown).toHaveLength(total);
      expect(monterrey.every((id) => shown.includes(id))).toBe(true);
      expect(lejos.some((id) => shown.includes(id))).toBe(false);
      await expect(section.getByRole("link", { name: "Ver todo en Explorar" })).toHaveAttribute("href", /municipio=19039&radio=50/);
    } finally {
      await admin.from("listings").delete().in("id", inserted.data!.map((row) => row.id));
      await deleteUsers(admin, [owner.id]);
    }
  });

  // Bug de Rodrigo (1440): «Monterrey» escrito sin elegir la sugerencia no es filtro. Antes la lista tapaba «Aplicar»,
  // el panel se cerraba sin aplicar y seguían saliendo Guadalajara, Puebla y Querétaro con la píldora en «Ciudad».
  test("escritorio 1440: Ciudad sin elegir de la lista pide elegir; elegida, filtra con 50 km; Toda la CDMX y Todo Nuevo León", async ({ page }) => {
    test.setTimeout(240_000);
    const admin = adminClient();
    const owner = await createConfirmedUser(admin, "home-recientes-ciudad-1440");
    const model = (await admin.from("models").select("id,brand_id").eq("active", true).limit(1).single()).data!;
    const places = [["19039", "Monterrey"], ["14039", "Guadalajara"], ["21114", "Puebla"], ["22014", "Querétaro"]] as const;
    const inserted = await admin.from("listings").insert(places.map(([municipality_id, city], i) => ({
      municipality_id, city, owner_id: owner.id, status: "published", published_at: new Date(Date.now() + 120_000 + i * 1000).toISOString(),
      year: 1992, brand_id: model.brand_id, model_id: model.id, variant: `Ciudad ${city}`, price_mxn: 800_000, title: "ignorado", body_style: "Coupé",
    }))).select("id,city");
    expect(inserted.error).toBeNull();
    const monterrey = inserted.data!.filter((row) => row.city === "Monterrey").map((row) => row.id);
    const lejos = inserted.data!.filter((row) => row.city !== "Monterrey").map((row) => row.id);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/");
      const section = page.getByRole("region", { name: "Recién publicados" });
      await expect(cards(page)).toHaveCount(12);
      await toSection(page, -300);
      const open = async (name: string) => { await section.getByRole("button", { name: new RegExp(`^${name}`) }).click(); return page.getByRole("dialog", { name }); };
      let panel = await open("Tipo");
      await panel.getByRole("button", { name: "Coupé" }).click();
      await panel.getByRole("button", { name: "Aplicar" }).click();
      panel = await open("Precio");
      await panel.getByRole("slider", { name: "Precio: mínimo" }).focus();
      for (let i = 0; i < 4; i++) await page.keyboard.press("PageUp");
      await panel.getByRole("slider", { name: "Precio: máximo" }).focus();
      await page.keyboard.press("End");
      for (let i = 0; i < 42; i++) await page.keyboard.press("ArrowLeft");
      await panel.getByRole("button", { name: "Aplicar" }).click();

      // Texto sin elegir: la lista no tapa «Aplicar» y aplicar pide elegir; al cerrar, la píldora sigue en «Ciudad».
      panel = await open("Ciudad");
      await panel.getByRole("combobox", { name: "Municipio" }).fill("Monterrey");
      await expect(panel.getByRole("option", { name: /^Monterrey/ }).first()).toBeVisible();
      await panel.getByRole("button", { name: "Aplicar" }).click();
      await expect(panel.getByRole("alert")).toHaveText("Elige un municipio de la lista.");
      await expect(panel).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(section.getByRole("button", { name: "Ciudad", exact: true })).toBeVisible();
      await expect(section.getByRole("link", { name: "Ver todo en Explorar" })).not.toHaveAttribute("href", /municipio=/);

      // Elegida de la lista: radio por defecto 50 km, solo Monterrey y total igual a get_marketplace_total.
      panel = await open("Ciudad");
      await panel.getByRole("combobox", { name: "Municipio" }).fill("Monterrey");
      await panel.getByRole("option", { name: /^Monterrey/ }).first().click();
      await expect(panel.getByRole("radio", { name: "50 km", exact: true })).toHaveAttribute("aria-checked", "true");
      await panel.getByRole("button", { name: "Aplicar" }).click();
      await expect(section.getByRole("button", { name: "Ciudad: Monterrey · 50 km" })).toBeVisible();
      await expect(section.getByRole("status")).toHaveText("No hay más autos", { timeout: 15_000 });
      const real = await admin.rpc("get_marketplace_total", {
        filters: { style: "coupé", price_min: 400_000, price_max: 1_500_000, location: { municipalityId: "19039", radiusKm: 50 } },
      });
      expect(real.error).toBeNull();
      const shown = await cards(page).evaluateAll((items) => items.map((item) => item.getAttribute("data-listing-id")));
      expect(shown).toHaveLength(real.data as number);
      expect(monterrey.every((id) => shown.includes(id))).toBe(true);
      expect(lejos.some((id) => shown.includes(id))).toBe(false);

      // CDMX (BR-35): «Toda la CDMX» primero y luego sus 16 alcaldías.
      panel = await open("Ciudad");
      await panel.getByRole("button", { name: "Quitar ubicación" }).click();
      for (const query of ["CDMX", "Ciudad de México"]) {
        await panel.getByRole("combobox", { name: "Municipio" }).fill(query);
        await expect(panel.getByRole("option")).toHaveCount(17);
        await expect(panel.getByRole("option").first()).toHaveText("Toda la CDMX");
        await expect(panel.getByRole("option", { name: /^Cuauhtémoc\s*CDMX$/ })).toBeVisible();
      }

      // Estado completo: «Todo Nuevo León» primero; aplicado, sin radio, solo autos de Nuevo León.
      await panel.getByRole("combobox", { name: "Municipio" }).fill("Nuevo León");
      await expect(panel.getByRole("option").first()).toHaveText("Todo Nuevo León");
      await panel.getByRole("option", { name: "Todo Nuevo León" }).click();
      await expect(panel.getByRole("radiogroup", { name: "Radio de búsqueda" })).toHaveCount(0);
      await panel.getByRole("button", { name: "Aplicar" }).click();
      await expect(section.getByRole("button", { name: "Ciudad: Todo Nuevo León" })).toBeVisible();
      await expect(section.getByRole("status")).toHaveText("No hay más autos", { timeout: 15_000 });
      const estado = await admin.rpc("get_marketplace_total", { filters: { style: "coupé", price_min: 400_000, price_max: 1_500_000, location: { stateId: "19" } } });
      expect(estado.error).toBeNull();
      const enEstado = await cards(page).evaluateAll((items) => items.map((item) => item.getAttribute("data-listing-id")));
      expect(enEstado).toHaveLength(estado.data as number);
      expect(monterrey.every((id) => enEstado.includes(id))).toBe(true);
      expect(lejos.some((id) => enEstado.includes(id))).toBe(false);
      await expect(section.getByRole("link", { name: "Ver todo en Explorar" })).toHaveAttribute("href", /estado=19/);
    } finally {
      await admin.from("listings").delete().in("id", inserted.data!.map((row) => row.id));
      await deleteUsers(admin, [owner.id]);
    }
  });
});
