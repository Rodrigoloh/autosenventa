import assert from "node:assert/strict";
import test from "node:test";
import {
  COMPLETE_BADGE_SCORE, draftCompleteness, draftReadiness, emptyPublishDraft, FEATURED_HINT_SCORE, MIN_PHOTOS, MIN_STORY_LENGTH, toKm,
  type PublishDraft,
} from "../src/lib/listing-completeness";
import { draftFromRows, listingFormValues, NO_ISSUES_TEXT, NO_MODS_TEXT, richPayload } from "../src/lib/publish-draft-mapping";

function minimal(): PublishDraft {
  return {
    ...emptyPublishDraft(),
    brandId: 1, modelId: 2, year: 1994, mileage: 120000, priceMxn: 240000, city: "Puebla", stateRegion: "Puebla", transmission: "Manual",
    story: "x".repeat(MIN_STORY_LENGTH), hasIssues: false, hasMods: false,
    attestations: { attest_owner_authorized: true, attest_information_truthful: true, attest_modifications_and_issues_disclosed: true, attest_legal_documentation: true },
  };
}

test("los mínimos bastan para enviar y lo recomendado no bloquea", () => {
  const readiness = draftReadiness(minimal(), { photoCount: MIN_PHOTOS, hasPublicUsername: true });
  assert.deepEqual(readiness, { ready: true, missing: [] });
});

test("cada faltante apunta a su paso y campo, en orden", () => {
  const { missing } = draftReadiness(emptyPublishDraft(), { photoCount: 2, hasPublicUsername: false });
  assert.deepEqual(missing.map((item) => `${item.step}:${item.field}`), [
    "1:brand", "1:model", "1:year", "1:mileage", "1:price", "1:location", "1:transmission",
    "2:photos", "3:story", "5:hasIssues", "5:hasMods", "6:attestations", "7:username",
  ]);
  assert.equal(missing.find((item) => item.field === "photos")?.message, "Agrega 4 fotos más; el mínimo es 6.");
});

test("con «Sí» hace falta al menos una tarjeta con descripción", () => {
  const draft = { ...minimal(), hasIssues: true, hasMods: true, mods: [{ id: "a", category: "exhaust" as const, description: " ", photoId: null }] };
  const fields = draftReadiness(draft, { photoCount: MIN_PHOTOS }).missing.map((item) => item.field);
  assert.deepEqual(fields, ["flaws", "mods"]);
});

test("la marca o el modelo escritos a mano cuentan como elegidos", () => {
  const draft = { ...minimal(), brandId: null, modelId: null, customBrand: "Lotus", customModel: "Elan" };
  assert.equal(draftReadiness(draft, { photoCount: MIN_PHOTOS }).ready, true);
});

test("los mínimos valen 60 y una ficha llena llega a 100", () => {
  assert.equal(draftCompleteness(minimal(), { photoCount: MIN_PHOTOS }).score, 60);
  const full: PublishDraft = {
    ...minimal(), engine: "1.8 L", fuelType: "Gasolina", bodyStyle: "Convertible", drivetrain: "Trasera", exteriorColor: "Rojo", interiorColor: "Negro",
    ownershipHistory: "y".repeat(60), saleReason: "Mudanza", documentType: "original_invoice", taxes: "yes", equipment: ["A", "B", "C"],
    services: [{ id: "s", date: "2024-01-01", mileage: 1000, unit: "km", description: "Afinación", hasProof: false, proofName: null }],
    videos: [{ id: "v", type: "cold_start", url: "https://youtu.be/x" }],
  };
  const result = draftCompleteness(full, { photoCount: 12 });
  assert.equal(result.score, 100);
  assert.deepEqual(result.suggestions, []);
  assert.ok(FEATURED_HINT_SCORE < COMPLETE_BADGE_SCORE);
});

test("las sugerencias dicen cuánto suman y empiezan por la más valiosa", () => {
  const { suggestions } = draftCompleteness(minimal(), { photoCount: MIN_PHOTOS });
  assert.equal(suggestions[0].label, "+10 si agregas tus servicios");
  assert.deepEqual([suggestions[0].step, suggestions[0].field], [4, "services"]);
  assert.equal(suggestions.reduce((sum, item) => sum + item.points, 0), 40);
});

test("millas a kilómetros", () => {
  assert.equal(toKm(100, "mi"), 161);
  assert.equal(toKm(100, "km"), 100);
  assert.equal(toKm(null, "mi"), null);
});

test("«No» se guarda como el texto que hoy revisa el servidor y vuelve a leerse como «No»", () => {
  const values = listingFormValues(minimal());
  assert.equal(values.known_issues, NO_ISSUES_TEXT);
  assert.equal(values.modifications, NO_MODS_TEXT);
  const back = draftFromRows({ id: "l", ...values }, { ownership: null, documentation: null, equipment: [], modifications: [], flaws: [], services: [], videos: [] });
  assert.equal(back.hasIssues, false);
  assert.equal(back.hasMods, false);
});

test("las tarjetas se guardan con tipo en español y conservan el tipo al volver", () => {
  const draft: PublishDraft = { ...minimal(), hasIssues: true, flaws: [{ id: "f", category: "brakes", description: "Rechinan al frenar", photoId: "foto-ajena" }] };
  assert.equal(listingFormValues(draft).known_issues, "Frenos: Rechinan al frenar");
  const payload = richPayload("l", draft, { documentation: null, includedItems: [], photoIds: new Set(["foto-propia"]) });
  assert.deepEqual(payload.listing_flaws, [{ listing_id: "l", category: "mechanical", title: "Frenos", description: "Rechinan al frenar", photo_id: null, sort_order: 0 }]);
  const back = draftFromRows({ id: "l", known_issues: "Frenos: Rechinan al frenar" }, {
    ownership: null, documentation: null, equipment: [], modifications: [], services: [], videos: [], flaws: payload.listing_flaws,
  });
  assert.equal(back.flaws[0].category, "brakes");
});

test("un texto libre anterior al asistente se vuelve tarjeta para no perderse", () => {
  const back = draftFromRows({ id: "l", modifications: "Escape deportivo" }, { ownership: null, documentation: null, equipment: [], modifications: [], flaws: [], services: [], videos: [] });
  assert.equal(back.hasMods, true);
  assert.equal(back.mods[0].description, "Escape deportivo");
});
