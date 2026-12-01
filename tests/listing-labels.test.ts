import assert from "node:assert/strict";
import test from "node:test";
import { richFieldLabel, richValueLabel } from "../src/lib/listing-labels";

test("las etiquetas traducen los códigos según su campo", () => {
  assert.equal(richValueLabel("insurance_current", "yes"), "Sí");
  assert.equal(richValueLabel("type", "walkaround"), "Recorrido");
  assert.equal(richValueLabel("category", "other", "modification"), "Otra");
  assert.equal(richValueLabel("category", "other", "flaw"), "Otro");
  assert.equal(richFieldLabel("document_available"), "El propietario declara tener comprobante");
});

test("las etiquetas distinguen los valores vacíos y no alteran textos ni códigos desconocidos", () => {
  assert.equal(richValueLabel("mileage_km", 0), "0");
  assert.equal(richValueLabel("document_available", false), "No");
  assert.equal(richValueLabel("keys_count", null), "Sin especificar");
  // «yes» como nombre de un equipo es texto del propietario, no un código.
  assert.equal(richValueLabel("name", "yes"), "yes");
  assert.equal(richValueLabel("document_type", "codigo_nuevo"), "codigo_nuevo");
  assert.equal(richFieldLabel("campo_nuevo"), "campo_nuevo");
});
