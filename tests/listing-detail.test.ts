import assert from "node:assert/strict";
import { test } from "node:test";
import { buildListingDetail, coverOrientation, EMPTY_RICH, type PublicListing, type RichListingData } from "../src/lib/listing-detail";

const base: PublicListing = {
  publishedAt: null, updatedAt: null,
  id: "1", title: "ignorado", year: 1994, variant: null, price_mxn: 385000, mileage_km: null, city: null, state_region: null,
  exterior_color: null, interior_color: null, body_style: null, transmission: null, drivetrain: null, fuel_type: null, engine: null,
  owner_description: null, ownership_history: null, maintenance_history: null, modifications: null, known_issues: null, sale_reason: null,
  brand_name: "Mazda", model_name: "MX-5", owner_username: "prueba",
};

test("sin datos, «Lo que cuenta el vendedor» dice «Sin detalle» y no «sin defectos»", () => {
  const detail = buildListingDetail(base, EMPTY_RICH);
  assert.deepEqual(detail.checklist.map((item) => [item.label, item.status]), [
    ["Mantenimiento", "Sin detalle"],
    ["Detalles a considerar", "Sin detalle"],
    ["Documentos", "Sin información"],
  ]);
  assert.equal(detail.specs.some((item) => item.value), false);
  assert.equal(detail.papers.some((item) => item.value), false);
  assert.equal(detail.timeline.length, 0);
  assert.equal(detail.accent, "1994");
  assert.deepEqual(detail.facts, []);
});

test("los datos declarados llenan la lista, la bitácora y la ficha sin estimar", () => {
  const rich: RichListingData = {
    ...EMPTY_RICH,
    ownership: { ownedSinceMonth: 3, ownedSinceYear: 2021, knownOwnerCount: "unknown", ownershipNotes: null, originalityStatus: "unknown", vinMasked: "***0000" },
    documentation: { document_type: "original_invoice", service_history_level: "partial", owners_manual: "unknown" },
    flaws: [
      { id: "f1", category: "interior", title: "Grieta", description: "Tablero", photo_id: "p1" },
      { id: "f2", category: "other", title: "Ruido", description: "Al frenar", photo_id: null },
    ],
    serviceRecords: [
      { id: "s1", service_date: "2023-05-01", mileage_km: 90000, description: "Frenos", document_available: true },
      { id: "s2", service_date: null, mileage_km: null, description: "Bomba", document_available: false },
    ],
  };
  const detail = buildListingDetail({ ...base, mileage_km: 128000, transmission: "Manual", known_issues: "Texto libre" }, rich);
  assert.deepEqual(detail.checklist.map((item) => [item.status, item.note]), [
    ["Incluido", "Historial parcial, 2 registros, con comprobante"],
    ["Incluido", "2 detalles declarados, 1 con foto"],
    ["Declarados", "Factura original"],
  ]);
  assert.deepEqual(detail.timeline.map((event) => [event.year, event.mileageKm, event.text]), [
    [2021, null, "Con el propietario actual desde marzo de 2021"],
    [2023, 90000, "Frenos"],
  ]);
  assert.deepEqual(detail.undatedServices.map((record) => record.id), ["s2"]);
  assert.equal(detail.flaws[0].kicker, "Interior · 1 de 2");
  // Lo estructurado no oculta el texto libre.
  assert.deepEqual(detail.knowWords, [{ label: "Problemas conocidos", body: "Texto libre" }]);
  const rows = (items: typeof detail.specs) => Object.fromEntries(items.filter((item) => item.value).map((item) => [item.label, item.value]));
  // La mecánica y los papeles van en bloques distintos.
  assert.deepEqual(rows(detail.specs), { Kilometraje: "128,000 km", Transmisión: "Manual", "VIN/NIV": "***0000" });
  assert.deepEqual(rows(detail.papers), { Documento: "Factura original", "Historial de servicio": "Parcial" });
  assert.deepEqual(detail.facts, ["128,000 km", "Manual"]);
});

test("la portada es vertical solo si es más alta que ancha", () => {
  assert.equal(coverOrientation(undefined), "landscape");
  assert.equal(coverOrientation({ width: 2400, height: 1600 }), "landscape");
  assert.equal(coverOrientation({ width: 1600, height: 2400 }), "portrait");
});

test("el mantenimiento se marca con cualquier dato: texto libre, registros o nivel", () => {
  const status = (listing: PublicListing, rich: RichListingData) => buildListingDetail(listing, rich).checklist[0].status;
  assert.equal(status({ ...base, maintenance_history: "Afinación en 2024" }, EMPTY_RICH), "Incluido");
  assert.equal(status(base, { ...EMPTY_RICH, documentation: { service_history_level: "complete" } }), "Incluido");
  assert.equal(status(base, { ...EMPTY_RICH, serviceRecords: [{ id: "s", service_date: null, mileage_km: null, description: "Frenos", document_available: false }] }), "Incluido");
  assert.equal(status(base, { ...EMPTY_RICH, documentation: { service_history_level: "unknown" } }), "Sin detalle");
});
