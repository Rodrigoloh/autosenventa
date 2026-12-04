import assert from "node:assert/strict";
import test from "node:test";
import { createMockSavedAdapter, getSavedStateInBatches, savedErrorTone } from "../src/lib/saved";
import type { PublicListingSummary } from "../src/lib/public-marketplace";

const listing = (n: number): PublicListingSummary => ({
  engine: null, transmission: null, updatedAt: null,
  id: `id-${n}`, title: `Auto ${n}`, year: 1990, variant: null, priceMxn: 300000, mileageKm: null,
  city: null, stateRegion: null, isFeatured: false, featuredOrder: null, publishedAt: null,
  brandName: null, modelName: null, photos: [],
});
const listings = Array.from({ length: 45 }, (_, i) => listing(i));

test("setSaved es idempotente y devuelve el estado resultante", async () => {
  let t = 0;
  const adapter = createMockSavedAdapter({ listings, now: () => ++t });
  assert.deepEqual(await adapter.setSaved("id-1", true), { ok: true, saved: true });
  assert.deepEqual(await adapter.setSaved("id-1", true), { ok: true, saved: true });
  const page = await adapter.listSaved();
  assert.ok(page.ok && page.items.length === 1 && page.items[0].isSaved);
  assert.deepEqual(await adapter.setSaved("nope", true), { ok: false, error: "NOT_FOUND" });
});

test("anónimo: AUTH_REQUIRED y todo false", async () => {
  const adapter = createMockSavedAdapter({ signedIn: false, listings });
  assert.deepEqual(await adapter.setSaved("id-1", true), { ok: false, error: "AUTH_REQUIRED" });
  assert.deepEqual(await adapter.getSavedState(["id-1"]), { "id-1": false });
  assert.deepEqual(await adapter.listSaved(), { ok: false, error: "AUTH_REQUIRED" });
});

test("tope de 40 cambios por minuto", async () => {
  const adapter = createMockSavedAdapter({ listings, now: () => 1000 });
  for (let i = 0; i < 40; i++) assert.equal((await adapter.setSaved(`id-${i}`, true)).ok, true);
  assert.deepEqual(await adapter.setSaved("id-41", true), { ok: false, error: "RATE_LIMITED" });
  assert.equal(savedErrorTone("RATE_LIMITED"), "aviso");
});

test("lotes de 100 IDs y paginación con hiddenCount global", async () => {
  let t = 0;
  const adapter = createMockSavedAdapter({ listings, hiddenCount: 3, now: () => (t += 2000) });
  for (let i = 0; i < 25; i++) await adapter.setSaved(`id-${i}`, true);
  const ids = Array.from({ length: 230 }, (_, i) => `id-${i % 45}-${i}`).concat(["id-0"]);
  const state = await getSavedStateInBatches(adapter, ids);
  assert.equal(state["id-0"], true);
  const first = await adapter.listSaved();
  assert.ok(first.ok && first.items.length === 20 && first.nextCursor && first.hiddenCount === 3);
  const second = await adapter.listSaved({ cursor: first.nextCursor! });
  assert.ok(second.ok && second.items.length === 5 && second.nextCursor === null && second.hiddenCount === 3);
});
