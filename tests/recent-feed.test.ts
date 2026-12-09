import assert from "node:assert/strict";
import test from "node:test";
import { exploreImagePath, exploreImageSlug } from "../src/lib/explore-images";
import { activeRecentFilters, appendUnique, EMPTY_RECENT_FILTERS, recentExploreHref, recentMarketplaceFilters, recentPillValue } from "../src/lib/recent-feed";
import type { PublicListingSummary } from "../src/lib/public-marketplace";

test("Recién publicados: filtros a /autos, chips activos y páginas sin repetidos", () => {
  const filters = { era: "1990s", budget: "250k-500k..500k-1m", style: "Pickup", location: { municipalityId: "19039", radiusKm: 50 as const, name: "Monterrey, Nuevo León" } };
  assert.equal(recentExploreHref(EMPTY_RECENT_FILTERS), "/autos");
  assert.equal(recentExploreHref(filters), "/autos?estilo=Pickup&presupuesto=250k-500k..500k-1m&epoca=1990s&municipio=19039&radio=50");
  assert.equal(recentMarketplaceFilters(filters, 3).page, 3);
  assert.equal(recentMarketplaceFilters({ ...filters, era: "inventado" }).era, "");
  assert.deepEqual(activeRecentFilters(filters).map((chip) => chip.label), ["1990–99", "$250 mil – $1 M", "Pickup", "Monterrey, Nuevo León · 50 km"]);
  assert.deepEqual(activeRecentFilters(EMPTY_RECENT_FILTERS), []);
  assert.equal(recentPillValue({ ...EMPTY_RECENT_FILTERS, budget: "1m-2m" }, "budget"), "$1,000,000–$2,000,000");
  assert.equal(recentPillValue({ ...EMPTY_RECENT_FILTERS, budget: "under-250k..250k-500k" }, "budget"), "Hasta $500,000");
  assert.equal(recentPillValue({ ...EMPTY_RECENT_FILTERS, budget: "2m-plus" }, "budget"), "Desde $2,000,000");
  assert.equal(recentPillValue({ ...EMPTY_RECENT_FILTERS, location: { municipalityId: "19046", radiusKm: 50, name: "San Pedro Garza García, Nuevo León" } }, "location"), "San Pedro Garza García · 50 km");
  const car = (id: string) => ({ id }) as PublicListingSummary;
  assert.deepEqual(appendUnique([car("a"), car("b")], [car("b"), car("c")]).map((listing) => listing.id), ["a", "b", "c"]);
});

test("Explorar: nombre de archivo por categoría", () => {
  assert.equal(exploreImagePath(exploreImageSlug("estilo", "Coupé")), "/home/explorar/coupe.jpg");
  assert.equal(exploreImageSlug("estilo", "Vagoneta"), "wagon");
  assert.equal(exploreImageSlug("epoca", "1980s"), "epoca-1980s");
  assert.equal(exploreImageSlug("presupuesto", "2m-plus"), "presupuesto-2m-plus");
});
