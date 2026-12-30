import assert from "node:assert/strict";
import test from "node:test";
import { featuredWithFill, heroSlides } from "../src/lib/home-picks";
import type { PublicListingSummary } from "../src/lib/public-marketplace";

const car = (n: number, score = 50) => ({ id: `id-${n}`, completenessScore: score, publishedAt: new Date(2026, 0, n).toISOString(), photos: [] }) as unknown as PublicListingSummary;
const ids = (slides: { listing: PublicListingSummary }[]) => slides.map((slide) => slide.listing.id);

test("hero: semana → editoriales en orden → relleno por puntaje; máximo 5, sin repetidos", () => {
  const publicados = [car(1, 10), car(2, 90), car(3, 70), car(4, 90), car(5, 20), car(6, 95)];
  const slides = heroSlides({ weekly: car(1), premium: [car(5), car(1)], featured: [car(5)] }, publicados);
  assert.deepEqual(ids(slides), ["id-1", "id-5", "id-6", "id-4", "id-2"]);
  assert.deepEqual(slides.map((slide) => slide.label), ["Auto de la semana", "Destacado", null, null, null]);
});

test("hero: sin semana empieza por los editoriales; con pocos publicados muestra los que hay", () => {
  assert.deepEqual(ids(heroSlides({ weekly: null, premium: [], featured: [car(3)] }, [car(3), car(2)])), ["id-3", "id-2"]);
  assert.deepEqual(heroSlides({ weekly: null, premium: [], featured: [] }, []), []);
});

test("Destacados no repiten ningún auto del hero", () => {
  const publicados = Array.from({ length: 9 }, (_, i) => car(i + 1, 90 - i));
  const hero = heroSlides({ weekly: null, premium: [], featured: [] }, publicados);
  const destacados = featuredWithFill([], publicados, ids(hero)).listings;
  assert.equal(destacados.some((listing) => ids(hero).includes(listing.id)), false);
});

test("hero BR-36: respeta el orden y las etiquetas del contrato; omite los que no están publicados", async () => {
  const { heroFromCards } = await import("../src/lib/home-picks");
  const slides = heroFromCards([{ id: "id-3", labelType: "weekly" }, { id: "id-9", labelType: "featured" }, { id: "id-1", labelType: "featured" }, { id: "id-2", labelType: "fill" }], [car(1), car(2), car(3)]);
  assert.deepEqual(ids(slides), ["id-3", "id-1", "id-2"]);
  assert.deepEqual(slides.map((slide) => slide.label), ["Auto de la semana", "Destacado", null]);
});

test("reparto: el hero deja al menos 3 para Destacados; mínimo 1, máximo 5", async () => {
  const { heroLimit } = await import("../src/lib/home-picks");
  assert.deepEqual([0, 1, 3, 4, 5, 6, 8, 9, 20].map(heroLimit), [1, 1, 1, 1, 2, 3, 5, 5, 5]);
});
