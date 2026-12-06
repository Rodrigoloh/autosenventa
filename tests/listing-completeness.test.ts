import assert from "node:assert/strict";
import test from "node:test";
import {
  COMPLETE_BADGE_SCORE, draftCompleteness, draftReadiness, emptyPublishDraft, FEATURED_HINT_SCORE, MIN_PHOTOS, MIN_STORY_LENGTH, toKm,
  wizardIssues, wizardSuggestions,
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
  assert.equal(readiness.canSubmit, true);
  assert.ok(readiness.items.every((item) => item.level === "required" && item.satisfied && item.hint === null));
});

test("cada faltante apunta a su paso y campo, en orden", () => {
  const issues = wizardIssues(draftReadiness(emptyPublishDraft(), { photoCount: 2, hasPublicUsername: false }));
  assert.deepEqual(issues.map((item) => `${item.step}:${item.field}`), [
    "1:brand", "1:model", "1:year", "1:mileage", "1:price", "1:location", "1:transmission",
    "2:photos", "3:story", "5:hasIssues", "5:hasMods", "6:attestations", "7:username",
  ]);
  assert.equal(issues.find((item) => item.field === "photos")?.message, "Agrega 4 fotos más; el mínimo es 6.");
});

test("historia de 119 no alcanza y 120 sí, contando caracteres Unicode", () => {
  const at = (story: string) => draftReadiness({ ...minimal(), story }, { photoCount: MIN_PHOTOS }).canSubmit;
  assert.equal(at("ñ".repeat(119)), false);
  assert.equal(at(`  ${"ñ".repeat(120)}  `), true);
  assert.equal(draftReadiness(minimal(), { photoCount: 5 }).canSubmit, false);
  assert.equal(draftReadiness({ ...minimal(), mileage: 0 }, { photoCount: MIN_PHOTOS }).canSubmit, true);
});

test("con «Sí» hace falta al menos una tarjeta con descripción", () => {
  const draft = { ...minimal(), hasIssues: true, hasMods: true, mods: [{ id: "a", category: "exhaust" as const, description: " ", photoId: null }] };
  const fields = wizardIssues(draftReadiness(draft, { photoCount: MIN_PHOTOS })).map((item) => item.field);
  assert.deepEqual(fields, ["flaws", "mods"]);
});

test("la marca o el modelo escritos a mano cuentan como elegidos", () => {
  const draft = { ...minimal(), brandId: null, modelId: null, customBrand: "Lotus", customModel: "Elan" };
  assert.equal(draftReadiness(draft, { photoCount: MIN_PHOTOS }).canSubmit, true);
});

test("el desglose sigue la distribución de BR-28: suma 100 y los mínimos no dan puntos", () => {
  const { score, breakdown } = draftCompleteness({ ...minimal(), hasIssues: null, hasMods: null }, { photoCount: MIN_PHOTOS });
  assert.equal(breakdown.reduce((sum, item) => sum + item.points, 0), 100);
  assert.equal(score, 0);
  assert.deepEqual(breakdown.map((item) => item.key), [
    "datedServices", "serviceReceipts", "legalStatus", "documents", "engine", "drivetrain", "colors", "photos", "video", "defects", "modifications",
  ]);
  assert.equal(draftCompleteness(minimal(), { photoCount: MIN_PHOTOS }).score, 15, "«No» explícito en problemas y modificaciones");
});

const service = (date: string, description: string, hasProof = false) => ({ id: date + description, date, mileage: 1000, unit: "km" as const, description, hasProof, proofName: null });

test("una ficha llena llega a 100 y 11 fotos no ganan la galería", () => {
  const full: PublishDraft = {
    ...minimal(), engine: "1.8 L", drivetrain: "Trasera", exteriorColor: "Rojo", interiorColor: "Negro",
    documentType: "original_invoice", origin: "nacional", plates: "Puebla", taxes: "yes", verification: "not_applicable",
    circulationCard: "yes", insurance: "no",
    services: [service("2024-01-01", "Afinación", true), service("2024-06-01", "Frenos")],
    videos: [{ id: "v", type: "cold_start", url: "https://youtu.be/x" }],
  };
  const today = "2026-12-05";
  const result = draftCompleteness(full, { photoCount: 12, today });
  assert.equal(result.score, 100);
  assert.deepEqual(wizardSuggestions(result), []);
  assert.equal(draftCompleteness(full, { photoCount: 11, today }).score, 85);
  assert.ok(FEATURED_HINT_SCORE < COMPLETE_BADGE_SCORE);
});

test("servicios: fecha futura o repetido no cuentan", () => {
  const today = "2026-12-05";
  const at = (services: ReturnType<typeof service>[]) => draftCompleteness({ ...minimal(), services }, { photoCount: MIN_PHOTOS, today }).breakdown[0].earned;
  assert.equal(at([service("2027-01-01", "Afinación")]), 0);
  assert.equal(at([service("2024-01-01", "Afinación"), service("2024-01-01", "afinación ")]), 10);
  assert.equal(at([service("2024-01-01", "Afinación"), service("2024-02-01", "Llantas")]), 15);
});

test("las sugerencias dicen cuánto suman, llevan al campo y empiezan por la más valiosa", () => {
  const suggestions = wizardSuggestions(draftCompleteness(minimal(), { photoCount: MIN_PHOTOS }));
  assert.deepEqual(suggestions.slice(0, 2).map((item) => item.label), ["+15 si llegas a 12 fotos", "+15 si agregas tus servicios con fecha"]);
  assert.deepEqual([suggestions[1].step, suggestions[1].field], [4, "services"]);
  assert.equal(suggestions.reduce((sum, item) => sum + item.points, 0), 85);
});

test("una clave desconocida del servidor no rompe la vista", () => {
  const issues = wizardIssues({ canSubmit: false, items: [{ key: "nuevaRegla", label: "Algo nuevo", level: "required", satisfied: false, hint: null }] });
  assert.deepEqual(issues, [{ key: "nuevaRegla", step: 7, field: "nuevaRegla", message: "Algo nuevo" }]);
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
