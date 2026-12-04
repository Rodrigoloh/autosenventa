import assert from "node:assert/strict";
import test from "node:test";
import { pickHomeSelection } from "../src/lib/home-selection";
import type { PublicListingSummary } from "../src/lib/public-marketplace";

const car = (n: number, featured: number | null = null): PublicListingSummary => ({
  engine: null, transmission: null, updatedAt: null,
  id: `id-${n}`, title: `Auto ${n}`, year: 1990, variant: null, priceMxn: 300000, mileageKm: null, city: null, stateRegion: null,
  isFeatured: featured !== null, featuredOrder: featured, publishedAt: new Date(Date.UTC(2026, 0, n)).toISOString(),
  brandName: null, modelName: null, photos: [],
});
const ids = (list: PublicListingSummary[]) => list.map((listing) => listing.id);

test("con 2 destacados completa hasta 4 con los más recientes, sin repetir el auto de la semana", () => {
  const { weekCar, featured } = pickHomeSelection([car(1, 1), car(2, 2), car(3), car(4), car(5), car(6)]);
  assert.equal(weekCar?.id, "id-2");
  assert.deepEqual(ids(featured), ["id-1", "id-6", "id-5", "id-4"]);
});

test("nunca más de 6 destacados", () => {
  const { featured } = pickHomeSelection(Array.from({ length: 10 }, (_, i) => car(i + 1, i + 1)));
  assert.equal(featured.length, 6);
  assert.ok(!ids(featured).includes("id-10"));
});

test("sin destacados usa los recientes; con pocos anuncios muestra los que hay", () => {
  assert.deepEqual(ids(pickHomeSelection([car(1), car(2), car(3)]).featured), ["id-2", "id-1"]);
  assert.equal(pickHomeSelection([]).weekCar, null);
});
