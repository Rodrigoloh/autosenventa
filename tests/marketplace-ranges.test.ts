import assert from "node:assert/strict";
import test from "node:test";
import { BUDGET_RANGES, ERA_RANGES, parseMarketplaceFilters, marketplaceHref, rangeBounds, rangeLabel, rangeValue } from "../src/lib/marketplace-filters";

const year = (value: number) => String(value);

test("single and contiguous ranges", () => {
  assert.equal(rangeValue(ERA_RANGES, 1, 1), "1980s");
  assert.equal(rangeValue(ERA_RANGES, 1, 3), "1980s..2000s");
  assert.equal(rangeValue(ERA_RANGES, 0, ERA_RANGES.length - 1), "");
  assert.deepEqual(rangeBounds(ERA_RANGES, "1980s..2000s"), { min: 1980, max: 2010 });
  assert.deepEqual(rangeBounds(BUDGET_RANGES, "under-250k"), { min: null, max: 250_000 });
  assert.equal(rangeBounds(BUDGET_RANGES, "2m-plus..under-250k"), undefined);
  assert.equal(rangeBounds(BUDGET_RANGES, "under-250k..2m-plus"), undefined);
  assert.equal(rangeBounds(ERA_RANGES, "through-1979..2010-plus"), undefined);
  assert.equal(rangeBounds(ERA_RANGES, "1980s..1990s..2000s"), undefined);
  assert.equal(rangeLabel(ERA_RANGES, "1980s..2000s", year), "1980 – 2010");
  assert.equal(rangeLabel(ERA_RANGES, "1990s", year), "1990–99");
});

test("URL keeps contiguous ranges and drops invalid ones", () => {
  const filters = parseMarketplaceFilters({ presupuesto: "250k-500k..1m-2m", epoca: "nada" });
  assert.equal(filters.budget, "250k-500k..1m-2m");
  assert.equal(filters.era, "");
  assert.equal(marketplaceHref(filters, 1), "/autos?presupuesto=250k-500k..1m-2m");
});
