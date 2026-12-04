import assert from "node:assert/strict";
import test from "node:test";
import { createMockHomePicks, loadHomePicks } from "../src/lib/home-picks";
import type { PublicListingSummary } from "../src/lib/public-marketplace";

const car = (n: number, featured: number | null = null): PublicListingSummary => ({
  engine: null, transmission: null, updatedAt: null,
  id: `id-${n}`, title: `Auto ${n}`, year: 1990, variant: null, priceMxn: 300000, mileageKm: null, city: null, stateRegion: null,
  isFeatured: featured !== null, featuredOrder: featured, publishedAt: new Date(Date.UTC(2026, 0, n)).toISOString(),
  brandName: null, modelName: null, photos: [],
});
const ids = (list: PublicListingSummary[]) => list.map((listing) => listing.id);

test("hero: semana + 4 premium; destacados sin repetir el hero y hasta 6", async () => {
  const listings = Array.from({ length: 14 }, (_, i) => car(i + 1, i < 3 ? i + 1 : null));
  const picks = await loadHomePicks(createMockHomePicks(listings));
  assert.equal(picks.weekly?.id, "id-3");
  assert.deepEqual(ids(picks.premium), ["id-1", "id-2", "id-14", "id-13"]);
  assert.equal(picks.hero.length, 5);
  assert.equal(picks.featured.length, 6);
  assert.ok(picks.featured.every((listing) => !ids(picks.hero).includes(listing.id)));
  assert.deepEqual(ids(picks.mobileFeatured).slice(0, 4), ids(picks.premium));
  assert.ok(!ids(picks.mobileFeatured).includes("id-3"));
});

test("con pocos anuncios muestra los que hay", async () => {
  const picks = await loadHomePicks(createMockHomePicks([car(1), car(2)]));
  assert.deepEqual(ids(picks.hero), ["id-2", "id-1"]);
  assert.deepEqual(picks.featured, []);
  assert.equal((await loadHomePicks(createMockHomePicks([]))).weekly, null);
});
