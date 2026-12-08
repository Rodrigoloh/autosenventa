import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { emptyPublishDraft } from "../src/lib/br28-draft";
import { lecturaABorrador } from "../src/lib/captura/a-br28";
import { leer } from "../src/lib/captura/lector";

const casos: { texto: string }[] = JSON.parse(readFileSync("docs/design/publicar-v2/lector.casos.json", "utf8"));
const taxonomy = { brands: [{ id: 7, name: "Volkswagen" }, { id: 9, name: "Mazda" }], models: [{ id: 70, name: "Golf", brand_id: 7 }, { id: 90, name: "MX-5", brand_id: 9 }] };

test("el Golf GTI llena la ficha con los valores de BR-28", () => {
  const { patch, detectados } = lecturaABorrador(leer(casos[0].texto), emptyPublishDraft(), taxonomy);
  assert.deepEqual(
    [patch.brandId, patch.modelId, patch.variant, patch.year, patch.mileage, patch.mileageUnit, patch.priceMxn, patch.transmission, patch.documentType, patch.plates, patch.taxes, patch.city, patch.stateRegion],
    [7, 70, "GTI", 2017, 85000, "km", 385000, "Manual", "original_invoice", "Nuevo León", "yes", "San Pedro Garza García", "Nuevo León"],
  );
  assert.equal(patch.engine, "2.0 L turbo");
  assert.equal(patch.hasIssues, true);
  assert.equal(patch.flaws?.[0].category, "body");
  assert.equal(patch.hasMods, true);
  // Servicios por frase: «el último» toma su fecha y sus km, que no son los del auto (85 000).
  assert.equal(patch.services?.length, 2);
  assert.deepEqual([patch.services?.[1].date, patch.services?.[1].mileage], ["2026-03-01", 82000]);
  assert.ok(detectados.price?.fragmento?.includes("385,000"));
});

test("millas, importado y carrocería se traducen; nada se escribe sobre lo que ya llenó el vendedor", () => {
  const draft = { ...emptyPublishDraft(), priceMxn: 150000, transmission: "Manual" };
  const { patch, detectados, hallazgos } = lecturaABorrador(leer(casos[1].texto), draft, taxonomy);
  assert.deepEqual([patch.brandId, patch.modelId, patch.mileageUnit, patch.origin, patch.bodyStyle], [9, 90, "mi", "legalized_import", "Convertible"]);
  assert.equal(patch.priceMxn, undefined);
  assert.equal(patch.transmission, undefined);
  assert.equal(detectados.price, undefined);
  assert.ok(hallazgos.some((item) => item.etiqueta === "Precio" && item.campo === null));
});

test("una marca fuera del catálogo va como texto libre", () => {
  const { patch } = lecturaABorrador(leer("Lotus Elise 2005, 40 mil km, $900,000"), emptyPublishDraft(), taxonomy);
  assert.deepEqual([patch.brandId, patch.customBrand, patch.modelId, patch.customModel], [null, "Lotus", null, "Elise"]);
});

test("sin datos reconocibles no hay cambios", () => {
  const result = lecturaABorrador(leer("hola"), emptyPublishDraft(), taxonomy);
  assert.deepEqual(result.patch, {});
  assert.deepEqual(result.hallazgos, []);
});

test("las velocidades van a transmission_speeds (3–10) y no pisan lo escrito", () => {
  const { patch, detectados } = lecturaABorrador(leer(casos[0].texto), emptyPublishDraft(), taxonomy);
  assert.equal(patch.transmissionSpeeds, 6);
  assert.equal(detectados.transmissionSpeeds?.valor, "6 velocidades");
  const escrito = lecturaABorrador(leer(casos[0].texto), { ...emptyPublishDraft(), transmissionSpeeds: 5 }, taxonomy);
  assert.equal(escrito.patch.transmissionSpeeds, undefined);
  const vocho = lecturaABorrador(leer("Vocho 1992, 4 velocidades"), emptyPublishDraft(), taxonomy);
  assert.equal(vocho.patch.transmissionSpeeds, 4);
});

test("ubicación: cuenta dónde está ahora, no dónde lo encontró", () => {
  const { patch } = lecturaABorrador(leer("Golf 1990. Lo encontré en edomex y ahora lo tengo en queretaro queretaro"), emptyPublishDraft(), taxonomy);
  assert.deepEqual([patch.city, patch.stateRegion], ["Querétaro", "Querétaro"]);
});
