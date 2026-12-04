import assert from "node:assert/strict";
import test from "node:test";
import { budgetKey, countExplore, eraKey, matchesExplore, parseFacet, type ExploreItem } from "../src/lib/explore";

test("presupuesto: límite inferior inclusivo y superior exclusivo", () => {
  assert.equal(budgetKey(249_999), "under-250k");
  assert.equal(budgetKey(250_000), "250k-500k");
  assert.equal(budgetKey("500000"), "500k-1m");
  assert.equal(budgetKey(1_999_999), "1m-2m");
  assert.equal(budgetKey(2_000_000), "2m-plus");
  assert.equal(budgetKey(null), null);
  assert.equal(budgetKey(""), null);
});

test("época por año modelo", () => {
  assert.equal(eraKey(1979), "through-1979");
  assert.equal(eraKey(1980), "1980s");
  assert.equal(eraKey(1999), "1990s");
  assert.equal(eraKey(2009), "2000s");
  assert.equal(eraKey(2010), "2010-plus");
  assert.equal(eraKey(null), null);
});

const items: ExploreItem[] = [
  { priceMxn: 300_000, year: 1985, bodyStyle: "Coupé", brandName: "Porsche" },
  { priceMxn: 450_000, year: 1991, bodyStyle: "Convertible", brandName: "Mazda" },
  { priceMxn: null, year: 1988, bodyStyle: null, brandName: "Mazda" },
  { priceMxn: 2_000_000, year: null, bodyStyle: "Coupé", brandName: "Porsche" },
];

test("cada faceta respeta los demás filtros, no el suyo", () => {
  const counts = countExplore(items, { style: "Coupé" });
  assert.equal(counts.style.find((f) => f.key === "Coupé")?.count, 2);
  assert.equal(counts.style.find((f) => f.key === "Convertible")?.count, 1);
  assert.deepEqual(counts.brand, [{ key: "Porsche", label: "Porsche", count: 2 }]);
  assert.equal(counts.budget.find((f) => f.key === "2m-plus")?.count, 1);
});

test("un dato faltante no suma al rango y excluye con el filtro activo", () => {
  const counts = countExplore(items);
  assert.equal(counts.budget.reduce((sum, f) => sum + f.count, 0), 3);
  assert.equal(counts.era.reduce((sum, f) => sum + f.count, 0), 3);
  assert.equal(matchesExplore(items[2], { budget: "250k-500k" }), false);
  assert.equal(matchesExplore(items[2], {}), true);
});

test("solo acepta valores conocidos en la URL", () => {
  assert.equal(parseFacet("budget", "1m-2m"), "1m-2m");
  assert.equal(parseFacet("style", "Coupé"), "Coupé");
  assert.equal(parseFacet("era", "1950s"), "");
});

test("el adaptador simulado da el total de «Ver N autos» con los filtros", async () => {
  const { createMockExploreCounts } = await import("../src/lib/explore-counts");
  const adapter = createMockExploreCounts(items);
  assert.equal(await adapter.getMarketplaceTotal({}), 4);
  assert.equal(await adapter.getMarketplaceTotal({ brand: "Mazda", budget: "250k-500k" }), 1);
  assert.equal((await adapter.getExploreCounts({ style: "Coupé" })).brand[0].count, 2);
});
