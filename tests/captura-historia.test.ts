import assert from "node:assert/strict";
import test from "node:test";
import { armarHistoria } from "../src/lib/captura/historia";

test("arma la historia en primera persona solo con lo que se respondió", () => {
  assert.equal(
    armarHistoria({ llegada: "lo compré en 2018 a un amigo de Puebla", duenos: "2", uso: "los fines de semana en carretera", hecho: "afinación y llantas nuevas en 2024.", venta: "porque me mudo" }),
    "Lo compré en 2018 a un amigo de Puebla. Soy su segundo dueño. Lo uso los fines de semana en carretera. Le he hecho afinación y llantas nuevas en 2024. Lo vendo porque me mudo.",
  );
  assert.equal(armarHistoria({ llegada: "", duenos: "unknown", uso: "", hecho: "", venta: "ya casi no lo manejo" }), "Lo vendo porque ya casi no lo manejo.");
  assert.equal(armarHistoria({ llegada: "", duenos: "", uso: "", hecho: "", venta: "" }), "");
});
