import assert from "node:assert/strict";
import test from "node:test";
import { conteoTomas, draftCompleteness, emptyPublishDraft } from "@/lib/br28-draft";

const foto = (shots: string[]) => draftCompleteness(emptyPublishDraft(), { photoCount: shots.length, shots }).breakdown;
const puntos = (shots: string[], key: string) => foto(shots).find((item) => item.key === key)?.earned;

test("el contador Obligatorias del asistente coincide con el puntaje de tomas clave (BR-32)", () => {
  const seis = ["frente34", "trasera34", "lateral_der", "asientos_del", "tablero", "motor"];
  assert.equal(conteoTomas(seis).clave, 6);
  assert.equal(puntos(seis, "photos"), 8);
  assert.equal(conteoTomas(seis.slice(1)).clave, 5);
  assert.equal(puntos(seis.slice(1), "photos"), 0);
  // Un solo lateral cumple la clave y no cuenta como recomendado; el segundo sí.
  assert.equal(conteoTomas([...seis, "frente", "rines", "abajo"]).recomendadas, 3);
  assert.equal(puntos([...seis, "frente", "rines", "abajo"], "extraShots"), 0);
  assert.equal(conteoTomas([...seis, "frente", "rines", "abajo", "lateral_izq", "frente"]).recomendadas, 4);
  assert.equal(puntos([...seis, "frente", "rines", "abajo", "lateral_izq"], "extraShots"), 2);
});
