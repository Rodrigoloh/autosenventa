import assert from "node:assert/strict";
import test from "node:test";
import { createMockHomePicks, featuredWithFill, heroFallback, loadHomePicks } from "../src/lib/home-picks";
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

test("sin Auto de la semana el hero no queda vacío: destacado → mejor puntaje → más reciente", () => {
  const score = (listing: PublicListingSummary, completenessScore: number) => ({ ...listing, completenessScore });
  const sinSeleccion = { premium: [], featured: [] };
  assert.deepEqual(heroFallback({ premium: [car(9)], featured: [] }, [car(1)]), { listing: car(9), badge: "Destacado" });
  const destacado = heroFallback(sinSeleccion, [score(car(1), 90), score(car(2, 1), 40), score(car(3, 2), 60)]);
  assert.deepEqual([destacado?.listing.id, destacado?.badge], ["id-3", "Destacado"]);
  const comun = heroFallback(sinSeleccion, [score(car(1), 70), score(car(2), 70), score(car(3), 50)]);
  assert.deepEqual([comun?.listing.id, comun?.badge], ["id-2", null]);
  assert.equal(heroFallback(sinSeleccion, []), null);
});

test("Destacados: editoriales primero, relleno por puntaje hasta 3 sin repetir el hero; solo editoriales con badge", () => {
  const s = (n: number, value: number) => ({ ...car(n), completenessScore: value });
  const publicados = [s(1, 70), s(2, 60), s(3, 80), s(4, 60), s(5, 90)];
  // Ninguno llega a 85: el hero es id-5 (mayor puntaje) y Destacados se llena con los 3 siguientes.
  const sinEditorial = featuredWithFill([], publicados, ["id-5"]);
  assert.deepEqual(ids(sinEditorial.listings), ["id-3", "id-1", "id-4"]);
  assert.deepEqual(sinEditorial.editorialIds, []);
  // Un editorial: va primero con badge y el relleno no lo repite.
  const uno = featuredWithFill([s(5, 90)], publicados, ["id-3"]);
  assert.deepEqual(ids(uno.listings), ["id-5", "id-1", "id-4"]);
  assert.deepEqual(uno.editorialIds, ["id-5"]);
  // Tres o más editoriales: sin relleno.
  assert.deepEqual(ids(featuredWithFill([s(1, 90), s(2, 90), s(3, 90), s(4, 90)], publicados, []).listings), ["id-1", "id-2", "id-3", "id-4"]);
  // Solo existe el del hero: la sección se oculta.
  assert.deepEqual(featuredWithFill([], [s(1, 70)], ["id-1"]).listings, []);
});
