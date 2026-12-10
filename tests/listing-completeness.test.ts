import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_RECOMMENDED_WEIGHTS, draftCompleteness, draftReadiness, emptyPublishDraft, MIN_PHOTOS, MIN_STORY_LENGTH, SCORE_TARGETS, toKm,
  wizardIssues, wizardSuggestions, type PublishDraft,
} from "../src/lib/br28-draft";
import { draftFromRows, listingFormValues, richPayload, type RichRows } from "../src/lib/publish-draft-mapping";

const EMPTY_RICH: RichRows = { ownership: null, documentation: null, equipment: [], modifications: [], flaws: [], services: [], videos: [] };
const SERVICE_ID = "6f1c2b8e-3a4d-4e5f-9a0b-1c2d3e4f5a6b";

function minimal(): PublishDraft {
  return {
    ...emptyPublishDraft(),
    brandId: 1, modelId: 2, year: 1994, mileage: 120000, priceMxn: 240000, municipalityId: "21114", city: "Puebla", stateRegion: "Puebla", transmission: "Manual",
    story: "x".repeat(MIN_STORY_LENGTH), hasIssues: false, hasMods: false,
    attestations: { attest_owner_authorized: true, attest_information_truthful: true, attest_modifications_and_issues_disclosed: true, attest_legal_documentation: true },
  };
}
const valid = { brand: true, model: true };

test("los mínimos bastan para enviar y cada faltante apunta a su paso y campo", () => {
  assert.equal(draftReadiness(minimal(), { photoCount: MIN_PHOTOS, taxonomy: valid }).canSubmit, true);
  const issues = wizardIssues(draftReadiness(emptyPublishDraft(), { photoCount: 2, hasPublicUsername: false }));
  assert.deepEqual(issues.map((item) => `${item.step}:${item.field}`), [
    "1:brand", "1:model", "1:year", "1:mileage", "1:price", "1:location", "1:transmission",
    "2:photos", "3:story", "5:hasIssues", "5:hasMods", "6:attestations", "7:username",
  ]);
  assert.equal(issues.find((item) => item.field === "photos")?.message, "Agrega 4 fotos más; el mínimo es 6.");
});

test("marca y modelo valen según las taxonomías cargadas", () => {
  assert.equal(draftReadiness(minimal(), { photoCount: MIN_PHOTOS, taxonomy: { brand: true, model: false } }).canSubmit, false);
  const free = { ...minimal(), brandId: null, modelId: null, customBrand: "Lotus", customModel: "Elan" };
  assert.equal(draftReadiness(free, { photoCount: MIN_PHOTOS }).canSubmit, true);
});

test("el puntaje usa los pesos del servidor: mínimos 40 y recomendados 60", () => {
  const recommended = Object.values(DEFAULT_RECOMMENDED_WEIGHTS).reduce((sum, value) => sum + value, 0);
  assert.equal(recommended, 60);
  // BR-33: responder «no» a problemas y modificaciones da el mismo crédito que el detalle completo (3 + 3).
  assert.equal(draftCompleteness(minimal(), { photoCount: MIN_PHOTOS, taxonomy: valid }).score, 46);
  const heavier = draftCompleteness({ ...minimal(), engine: "1.8 L" }, { photoCount: MIN_PHOTOS, taxonomy: valid, weights: { engine: 9 } });
  assert.equal(heavier.breakdown.find((item) => item.key === "engine")?.earned, 9);
});

test("las sugerencias del asistente son solo lo recomendado y dicen cuánto suman", () => {
  const all = wizardSuggestions(draftCompleteness(minimal(), { photoCount: MIN_PHOTOS, taxonomy: valid }));
  const recommended = all.filter((item) => item.key in SCORE_TARGETS);
  // 60 recomendados − 6 ya ganados por responder «no» + 4 del video subido (bonus de BR-33).
  assert.equal(recommended.reduce((sum, item) => sum + item.points, 0), 58);
  assert.ok(recommended.every((item) => item.label.startsWith(`+${item.points} si `)));
  assert.equal(recommended[0].points, Math.max(...Object.values(DEFAULT_RECOMMENDED_WEIGHTS)));
});

test("Sí/No se guardan como booleano y no se deducen del texto legado", () => {
  const payload = richPayload("l", minimal(), { documentation: null, includedItems: [], photoIds: new Set() });
  assert.equal(payload.has_known_issues, false);
  assert.equal(payload.has_modifications, false);
  const legacy = draftFromRows({ id: "l", known_issues: "Rechina el clutch", modifications: "Ninguna", has_known_issues: null, has_modifications: null }, EMPTY_RICH);
  assert.equal(legacy.hasIssues, null);
  assert.equal(legacy.hasMods, null);
  assert.deepEqual([legacy.flaws, legacy.mods], [[], []]);
});

test("marca y modelo libres van en brand_text / model_text y sustituyen los ids", () => {
  const values = listingFormValues({ ...minimal(), customBrand: " Lotus ", customModel: "Elan" });
  assert.deepEqual([values.brand_id, values.model_id, values.brand_text, values.model_text], ["", "", "Lotus", "Elan"]);
  const back = draftFromRows({ id: "l", brand_id: 4, model_id: 9, brand_text: "Lotus", model_text: "Elan" }, EMPTY_RICH);
  assert.deepEqual([back.brandId, back.modelId, back.customBrand, back.customModel], [null, null, "Lotus", "Elan"]);
});

test("defectos con las diez claves, origen legal y entidad de emplacado", () => {
  const draft: PublishDraft = { ...minimal(), hasIssues: true, origin: "legalized_import", plates: "Jalisco",
    flaws: [{ id: "f", category: "brakes", description: "Rechinan al frenar", photoId: "foto-ajena" }] };
  const payload = richPayload("l", draft, { documentation: null, includedItems: [], photoIds: new Set(["foto-propia"]) });
  assert.deepEqual(payload.listing_flaws, [{ id: undefined, listing_id: "l", category: "brakes", title: "Frenos", description: "Rechinan al frenar", photo_ids: [], sort_order: 0 }]);
  assert.equal(payload.listing_documentation[0].legal_origin, "legalized_import");
  assert.equal(payload.listing_documentation[0].registration_region, "Jalisco");
  const back = draftFromRows({ id: "l", has_known_issues: true }, { ...EMPTY_RICH, flaws: payload.listing_flaws, documentation: payload.listing_documentation[0] });
  assert.deepEqual([back.flaws[0].category, back.origin, back.plates], ["brakes", "legalized_import", "Jalisco"]);
  // Defectos anteriores a BR-28 con categoría vieja: el título conserva el tipo.
  const old = draftFromRows({ id: "l", has_known_issues: true }, { ...EMPTY_RICH, flaws: [{ category: "mechanical", title: "Escape", description: "Fuga" }] });
  assert.equal(old.flaws[0].category, "exhaust");
});

test("los servicios conservan su UUID y el comprobante adjunto se reconoce al volver", () => {
  const draft: PublishDraft = { ...minimal(), services: [
    { id: SERVICE_ID, date: "2024-01-01", mileage: 100, unit: "mi", description: "Afinación", hasProof: true, proofName: "Comprobante adjunto" },
    { id: "temporal", date: "", mileage: null, unit: "km", description: "Llantas", hasProof: false, proofName: null },
  ] };
  const rows = richPayload("l", draft, { documentation: null, includedItems: [], photoIds: new Set() }).listing_service_records;
  assert.deepEqual(rows.map((row) => [row.id, row.mileage_km, row.document_available]), [[SERVICE_ID, 161, true], [undefined, null, false]]);
  const back = draftFromRows({ id: "l" }, { ...EMPTY_RICH, receipts: [SERVICE_ID], services: [{ id: SERVICE_ID, service_date: "2024-01-01", description: "Afinación", document_available: true }] });
  assert.equal(back.services[0].proofName, "Comprobante adjunto");
});

test("millas a kilómetros", () => {
  assert.equal(toKm(100, "mi"), 161);
  assert.equal(toKm(100, "km"), 100);
  assert.equal(toKm(null, "mi"), null);
});

test("ubicación (BR-23): sin municipio elegido de la lista no se puede enviar, aunque haya ciudad escrita", () => {
  const sinMunicipio = { ...minimal(), municipalityId: "", city: "queretaro", stateRegion: "Querétaro" };
  const readiness = draftReadiness(sinMunicipio, { photoCount: MIN_PHOTOS, taxonomy: valid });
  assert.equal(readiness.canSubmit, false);
  assert.equal(wizardIssues(readiness).find((item) => item.field === "location")?.message, "Elige tu municipio de la lista.");
  assert.equal(draftFromRows({ id: "x", municipality_id: "22014", city: "Querétaro", state_region: "Querétaro" }, EMPTY_RICH).municipalityId, "22014");
});
