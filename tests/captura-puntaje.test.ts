import assert from "node:assert/strict";
import test from "node:test";
import { draftCompleteness, emptyPublishDraft } from "../src/lib/br28-draft";

const SEIS = ["frente34", "lateral_izq", "trasera34", "asientos_del", "tablero", "motor"];
const tomasClave = (shots?: (string | null)[]) =>
  draftCompleteness(emptyPublishDraft(), { photoCount: shots?.length ?? 0, shots }).breakdown.find((item) => item.key === "photos");

test("«Tomas clave» suma solo con las seis tomas distintas", () => {
  const completo = tomasClave(SEIS);
  assert.ok(completo && completo.earned === completo.points && completo.points > 0);
  assert.equal(tomasClave([...SEIS.slice(0, 5), "otra", null, "frente34"])?.earned, 0);
  assert.equal(tomasClave(Array(12).fill(null))?.earned, 0);
});
