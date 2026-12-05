import assert from "node:assert/strict";
import test from "node:test";
import { needsAttention, waitingLabel } from "../src/lib/staff-panel/attention";
import { nextWeekMx, toIsoMx, toLocalMx } from "../src/lib/staff-panel/editorial-period";

const now = new Date("2026-12-04T18:00:00Z");
const at = (h: number) => new Date(now.getTime() - h * 3600e3).toISOString();
const item = (id: string, h: number) => ({ id, kind: "listing" as const, title: id, since: at(h), href: `/staff/anuncios/${id}` });

test("requiere atención: solo más de 48 h, la más antigua primero", () => {
  const out = needsAttention([item("a", 50), item("b", 20), item("c", 120), item("d", 48)], now);
  assert.deepEqual(out.map((i) => i.id), ["c", "a", "d"]);
});

test("etiqueta de espera en horas y días", () => {
  assert.equal(waitingLabel(at(53), now), "53 h");
  assert.equal(waitingLabel(at(97), now), "4 d 1 h");
  assert.equal(waitingLabel(at(96), now), "4 d");
});

test("fechas editoriales en hora de Ciudad de México", () => {
  assert.equal(toIsoMx("2026-12-07T00:00"), "2026-12-07T00:00:00-06:00");
  assert.equal(toIsoMx("2026-12-07"), null);
  assert.equal(toLocalMx("2026-12-07T06:00:00Z"), "2026-12-07T00:00");
  // Viernes 4 de diciembre → lunes 7 al lunes 14.
  assert.deepEqual(nextWeekMx(now), { startsAt: "2026-12-07T00:00", endsAt: "2026-12-14T00:00" });
  // Un lunes por la mañana programa el lunes siguiente.
  assert.equal(nextWeekMx(new Date("2026-12-07T15:00:00Z")).startsAt, "2026-12-14T00:00");
});
