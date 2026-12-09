import assert from "node:assert/strict";
import test from "node:test";
import { aparece, PASO_DE, siguiente, TARJETAS, type Condiciones } from "../src/lib/publicar/tarjetas";
import { agregar, aTextoNormal, estaGritando, frasesSumables, quitarRuido, temasDe, tieneRuido } from "../src/lib/publicar/historia";

const leido: Condiciones = { hayDetectados: true, faltaBasico: false, forzarBasico: false };
const recorrer = (c: Condiciones) => {
  const orden = ["hola"] as string[];
  let actual = TARJETAS[0].id as Parameters<typeof siguiente>[0];
  while (actual !== "revisar") { actual = siguiente(actual, c); orden.push(actual); }
  return orden;
};

test("orden con texto leído y básicos completos: salta Lo básico", () => {
  assert.deepEqual(recorrer(leido), ["hola", "cuenta", "entendimos", "fotos", "tecnica", "historia", "estado", "equipo", "servicios", "papeles", "revisar"]);
});

test("sin detectados: no hay «Esto entendimos» y sí Lo básico", () => {
  const orden = recorrer({ hayDetectados: false, faltaBasico: true, forzarBasico: false });
  assert.ok(!orden.includes("entendimos"));
  assert.ok(orden.indexOf("basico") > orden.indexOf("fotos"));
});

test("falta un obligatorio: aparece Lo básico; el etiquetador nunca entra en la secuencia", () => {
  assert.ok(aparece("basico", { ...leido, faltaBasico: true }));
  assert.ok(!recorrer(leido).includes("etiquetar"));
  assert.equal(siguiente("revisar", leido), "revisar");
});

test("cada tarjeta tiene paso de BR-28", () => {
  for (const t of TARJETAS) assert.ok(PASO_DE[t.id] >= 1 && PASO_DE[t.id] <= 7, t.id);
});

test("temas cubiertos y frases sumables", () => {
  const historia = "Lo compré en 2019 en agencia, siempre con servicio.";
  const temas = Object.fromEntries(temasDe(historia).map((t) => [t.etiqueta, t.ok]));
  assert.equal(temas["Cómo llegó a ti"], true);
  assert.equal(temas["Qué le has hecho"], true);
  assert.equal(temas["Por qué lo vendes"], false);
  const frases = frasesSumables(historia, {
    knownOwners: "1", ownedSince: "2019-03-01", services: [{ date: "2024-05-10", hasProof: true }],
    equipment: ["Quemacocos", "CarPlay"], hasMods: false, mods: [], hasIssues: false,
  });
  assert.ok(frases.includes("Soy su primer dueño."));
  assert.ok(!frases.some((f) => f.startsWith("Tiene un servicio")), "ya habla de servicio");
  assert.ok(frases.includes("Viene con quemacocos y carplay."));
  assert.ok(frases.includes("Está original, sin modificaciones."));
});

test("mayúsculas, ruido y agregar", () => {
  const grito = "VENDO MI GTI 2018 MUY BIEN CUIDADO. SIEMPRE EN AGENCIA, NUNCA CHOCADO.";
  assert.ok(estaGritando(grito));
  assert.ok(!estaGritando(aTextoNormal(grito)));
  assert.match(aTextoNormal(grito), /^Vendo mi GTI 2018/);
  const sucio = "Muy cuidado. Precio a tratar. Whats 5512345678. Nunca chocado.";
  assert.ok(tieneRuido(sucio));
  assert.equal(quitarRuido(sucio), "Muy cuidado. Nunca chocado.");
  assert.equal(agregar("Muy cuidado", "Lo vendo porque ", true), "Muy cuidado.\n\nLo vendo porque ");
  assert.equal(agregar("", "Hola.", false), "Hola.");
});
