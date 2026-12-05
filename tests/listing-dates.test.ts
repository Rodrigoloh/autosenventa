import assert from "node:assert/strict";
import test from "node:test";
import { detailListingDates, relativeListingDate } from "../src/lib/listing-dates";

const now = new Date("2026-04-10T18:00:00Z");

test("relative card dates", () => {
  assert.equal(relativeListingDate(null, now), null);
  assert.equal(relativeListingDate("2026-04-10T15:00:00Z", now), "Hoy");
  assert.equal(relativeListingDate("2026-04-09T15:00:00Z", now), "Ayer");
  assert.equal(relativeListingDate("2026-04-02T15:00:00Z", now), "Hace 8 días");
  assert.equal(relativeListingDate("2026-03-11T15:00:00Z", now), "Hace 30 días");
  assert.equal(relativeListingDate("2026-03-01T15:00:00Z", now), "1 mar 2026");
});

test("relative dates use Mexico City days", () => {
  // 02:00 UTC del 10 es todavía el 9 en la Ciudad de México.
  assert.equal(relativeListingDate("2026-04-10T02:00:00Z", now), "Ayer");
});

test("detail dates", () => {
  assert.deepEqual(detailListingDates("2026-03-01T18:00:00Z", null), ["Publicado el 1 de marzo de 2026"]);
  assert.deepEqual(detailListingDates("2026-03-01T18:00:00Z", "2026-03-01T20:00:00Z"), ["Publicado el 1 de marzo de 2026"]);
  assert.deepEqual(detailListingDates("2026-03-01T18:00:00Z", "2026-03-20T18:00:00Z"), ["Publicado el 1 de marzo de 2026", "Actualizado el 20 de marzo de 2026"]);
  assert.deepEqual(detailListingDates(null, null), []);
});
