import assert from "node:assert/strict";
import test from "node:test";
import { exploreImagePath, exploreImageSlug } from "../src/lib/explore-images";
import { parseMarketplaceFilters, marketplaceHref, stylesLabel } from "../src/lib/marketplace-filters";
import {
  appendUnique, EMPTY_RECENT_FILTERS, normalizeRecentFilters, PRICE_STEPS, priceStepIndex, recentExploreHref, recentMarketplaceInput, recentPillValue,
} from "../src/lib/recent-feed";
import type { PublicListingSummary } from "../src/lib/public-marketplace";

test("Recién publicados (BR-34): rangos libres, tipos múltiples y URL de Explorar", () => {
  const filters = {
    yearMin: 1990, yearMax: 2010, priceMin: 250_000, priceMax: 650_000, styles: ["Coupé", "Sedán", "Pickup"],
    location: { municipalityId: "19039", radiusKm: 50 as const, name: "Monterrey, Nuevo León" },
  };
  assert.equal(recentExploreHref(EMPTY_RECENT_FILTERS), "/autos");
  const href = recentExploreHref(filters);
  assert.equal(href, "/autos?estilo=Coup%C3%A9%2CSed%C3%A1n%2CPickup&anio_min=1990&anio_max=2010&precio_min=250000&precio_max=650000&municipio=19039&radio=50");
  // Explorar lee la misma URL y la vuelve a escribir igual.
  const explore = parseMarketplaceFilters(Object.fromEntries(new URL(href, "https://x").searchParams));
  assert.deepEqual([explore.yearMin, explore.yearMax, explore.priceMin, explore.priceMax, explore.style], [1990, 2010, 250_000, 650_000, "Coupé,Sedán,Pickup"]);
  assert.equal(marketplaceHref(explore, 1), href);
  assert.deepEqual(recentMarketplaceInput(filters), {
    style: "Coupé,Sedán,Pickup", yearMin: 1990, yearMax: 2010, priceMin: 250_000, priceMax: 650_000, location: { municipalityId: "19039", radiusKm: 50 },
  });
  // Fuera de dominio se descarta; invertidos se intercambian; tipos repetidos se juntan.
  assert.deepEqual(normalizeRecentFilters({ ...EMPTY_RECENT_FILTERS, yearMin: 2010, yearMax: 1990, priceMin: -5, styles: ["Coupé", "coupé", " "] }),
    { ...EMPTY_RECENT_FILTERS, yearMin: 1990, yearMax: 2010, priceMin: null, styles: ["Coupé"] });
  assert.equal(parseMarketplaceFilters({ anio_min: "1800", precio_max: "1e6" }).yearMin, null);
});

test("Recién publicados: valores de las píldoras y escala de precio", () => {
  assert.equal(recentPillValue({ ...EMPTY_RECENT_FILTERS, yearMin: 1990, yearMax: 2010 }, "year"), "1990–2010");
  assert.equal(recentPillValue({ ...EMPTY_RECENT_FILTERS, yearMin: 1990 }, "year"), "Desde 1990");
  assert.equal(recentPillValue({ ...EMPTY_RECENT_FILTERS, priceMax: 500_000 }, "price"), "Hasta $500,000");
  assert.equal(recentPillValue({ ...EMPTY_RECENT_FILTERS, priceMin: 1_000_000, priceMax: 2_000_000 }, "price"), "$1,000,000–$2,000,000");
  assert.equal(recentPillValue({ ...EMPTY_RECENT_FILTERS, styles: ["Coupé", "Sedán", "SUV"] }, "style"), "Coupé +2");
  assert.equal(stylesLabel("Pickup"), "Pickup");
  assert.equal(recentPillValue({ ...EMPTY_RECENT_FILTERS, location: { municipalityId: "19046", radiusKm: 50, name: "San Pedro Garza García, Nuevo León" } }, "location"), "San Pedro Garza García · 50 km");
  assert.equal(recentPillValue(EMPTY_RECENT_FILTERS, "year"), "");
  // Pasos: 10 mil hasta 500 mil, 50 mil hasta 2 M, 250 mil después.
  const gaps = (from: number, to: number) => new Set(PRICE_STEPS.slice(1).map((step, i) => [PRICE_STEPS[i], step]).filter(([a]) => a >= from && a < to).map(([a, b]) => b - a));
  assert.deepEqual([...gaps(0, 500_000)], [10_000]);
  assert.deepEqual([...gaps(500_000, 2_000_000)], [50_000]);
  assert.deepEqual([...gaps(2_000_000, Infinity)], [250_000]);
  assert.equal(PRICE_STEPS[priceStepIndex(650_000, "min")], 650_000);
  assert.equal(priceStepIndex(null, "max"), PRICE_STEPS.length - 1);
  const car = (id: string) => ({ id }) as PublicListingSummary;
  assert.deepEqual(appendUnique([car("a"), car("b")], [car("b"), car("c")]).map((listing) => listing.id), ["a", "b", "c"]);
});

test("Explorar: nombre de archivo por categoría", () => {
  assert.equal(exploreImagePath(exploreImageSlug("estilo", "Coupé")), "/home/explorar/coupe.jpg");
  assert.equal(exploreImageSlug("estilo", "Vagoneta"), "wagon");
  assert.equal(exploreImageSlug("epoca", "1980s"), "epoca-1980s");
  assert.equal(exploreImageSlug("presupuesto", "2m-plus"), "presupuesto-2m-plus");
});

test("Ciudad por estado completo (BR-35): opciones, píldora y URL de Explorar", async () => {
  const { matchStates, wholeStateLabel } = await import("../src/lib/marketplace-location");
  assert.deepEqual(matchStates("CDMX").map((state) => state.id), ["09"]);
  assert.deepEqual(matchStates("Ciudad de México").map((state) => state.id), ["09"]);
  assert.deepEqual(matchStates("nuevo le").map((state) => state.id), ["19"]);
  assert.deepEqual(matchStates("Monterrey"), []);
  assert.equal(wholeStateLabel("09"), "Toda la CDMX");
  assert.equal(wholeStateLabel("19"), "Todo Nuevo León");
  const filters = { ...EMPTY_RECENT_FILTERS, location: { stateId: "19", name: "Todo Nuevo León" } };
  assert.equal(recentPillValue(filters, "location"), "Todo Nuevo León");
  assert.deepEqual(recentMarketplaceInput(filters), { style: "", yearMin: null, yearMax: null, priceMin: null, priceMax: null, location: { stateId: "19" } });
  assert.equal(recentExploreHref(filters), "/autos?estado=19");
  assert.deepEqual(parseMarketplaceFilters({ estado: "09" }).location, { stateId: "09" });
  assert.equal(parseMarketplaceFilters({ estado: "33" }).location, undefined);
  // Municipio con radio tiene prioridad sobre estado.
  assert.deepEqual(parseMarketplaceFilters({ municipio: "19039", radio: "50", estado: "19" }).location, { municipalityId: "19039", radiusKm: 50 });
});
