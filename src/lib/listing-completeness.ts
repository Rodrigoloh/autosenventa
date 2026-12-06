/**
 * Mínimos para enviar y puntaje de la ficha (BR-28).
 *
 * Codex entregará `getListingReadiness` y `getListingCompleteness` en el servidor. Mientras tanto,
 * `evaluatePublishDraft` calcula lo mismo en el cliente a partir del borrador del asistente, con la
 * forma del contrato, y `listing-completeness-mock.server.ts` lo aplica a los anuncios publicados.
 * Al llegar BR-28 se reemplaza el adaptador; las pantallas no cambian.
 */

export const MIN_PHOTOS = 6;
export const MIN_STORY_LENGTH = 120;
/** Por debajo, el paso 7 avisa (sin bloquear) que con más información puede salir en destacados. */
export const FEATURED_HINT_SCORE = 85;
/** Desde aquí, tarjeta y detalle muestran «Ficha completa». */
export const COMPLETE_BADGE_SCORE = 90;
export const KM_PER_MILE = 1.609344;

export const PUBLISH_STEPS = [
  { id: 1, slug: "auto", title: "El auto", short: "Auto" },
  { id: 2, slug: "fotos", title: "Fotos", short: "Fotos" },
  { id: 3, slug: "historia", title: "Historia", short: "Historia" },
  { id: 4, slug: "mantenimiento", title: "Mantenimiento", short: "Servicios" },
  { id: 5, slug: "detalles", title: "Detalles y modificaciones", short: "Detalles" },
  { id: 6, slug: "documentos", title: "Documentos", short: "Documentos" },
  { id: 7, slug: "revisar", title: "Revisar y enviar", short: "Revisar" },
] as const;
export type StepId = (typeof PUBLISH_STEPS)[number]["id"];

/** Tipos de defecto y modificación, en el orden del selector. Las claves son las de `listing_modifications`. */
export const PART_CATEGORIES = [
  ["engine", "Motor"],
  ["suspension", "Suspensión"],
  ["wheels", "Rines y llantas"],
  ["brakes", "Frenos"],
  ["exhaust", "Escape"],
  ["body", "Carrocería"],
  ["interior", "Interior"],
  ["electronics", "Electrónica"],
  ["drivetrain", "Tren motriz"],
  ["other", "Otro"],
] as const;
export type PartCategory = (typeof PART_CATEGORIES)[number][0];
export const PART_LABEL = Object.fromEntries(PART_CATEGORIES) as Record<PartCategory, string>;

export const ATTESTATIONS = [
  ["attest_owner_authorized", "Soy propietario del vehículo o estoy autorizado para venderlo."],
  ["attest_information_truthful", "La información que di es verdadera."],
  ["attest_modifications_and_issues_disclosed", "Declaré las modificaciones y los problemas conocidos."],
  ["attest_legal_documentation", "Tengo documentos que acreditan la propiedad y la situación legal del auto."],
] as const;
export type AttestationKey = (typeof ATTESTATIONS)[number][0];

export type MileageUnit = "km" | "mi";
export type ServiceCard = {
  id: string;
  /** AAAA-MM-DD del calendario nativo, o vacío. */
  date: string;
  mileage: number | null;
  unit: MileageUnit;
  description: string;
  hasProof: boolean;
  /** Nombre del comprobante elegido. El archivo se sube con BR-09; hoy solo se conserva el nombre. */
  proofName: string | null;
};
export type PartCard = { id: string; category: PartCategory; description: string; photoId: string | null };
export type VideoLink = { id: string; type: string; url: string };

export type PublishDraft = {
  brandId: number | null;
  modelId: number | null;
  /** «Usar "X"»: marca o modelo que no está en el catálogo. Se revisa antes de publicar. */
  customBrand: string;
  customModel: string;
  categoryId: number | null;
  variant: string;
  year: number | null;
  mileage: number | null;
  mileageUnit: MileageUnit;
  priceMxn: number | null;
  city: string;
  stateRegion: string;
  transmission: string;
  bodyStyle: string;
  drivetrain: string;
  fuelType: string;
  engine: string;
  exteriorColor: string;
  interiorColor: string;

  story: string;
  ownedSince: string;
  knownOwners: string;
  ownershipHistory: string;
  saleReason: string;

  services: ServiceCard[];
  maintenanceNotes: string;
  serviceHistoryLevel: string;

  hasIssues: boolean | null;
  flaws: PartCard[];
  hasMods: boolean | null;
  mods: PartCard[];
  originality: string;
  equipment: string[];
  videos: VideoLink[];

  documentType: string;
  origin: string;
  plates: string;
  taxes: string;
  keys: string;
  vin: string;
  attestations: Record<AttestationKey, boolean>;
};

/** Contrato de BR-28. `field` es la clave del campo en el asistente; la UI la convierte en enlace. */
export type ReadinessItem = { step: StepId; field: string; message: string };
export type ListingReadiness = { ready: boolean; missing: ReadinessItem[] };
export type CompletenessSuggestion = { step: StepId; field: string; points: number; label: string };
export type ListingCompleteness = { score: number; suggestions: CompletenessSuggestion[] };

export type ListingCompletenessAdapter = {
  getListingReadiness(listingId: string): Promise<ListingReadiness>;
  getListingCompleteness(listingId: string): Promise<ListingCompleteness>;
};

export type EvaluationContext = {
  /** Fotos finalizadas, sin las que están en proceso de eliminarse. */
  photoCount: number;
  /** Sin username público el servidor no acepta el envío. */
  hasPublicUsername?: boolean;
};

const filled = (value: string | null | undefined) => (value ?? "").trim().length > 0;
const cardsComplete = (cards: PartCard[]) => cards.length > 0 && cards.every((card) => filled(card.description));

/** Lo que exige el envío. Cada faltante apunta al primer campo que hay que corregir. */
export function draftReadiness(draft: PublishDraft, context: EvaluationContext): ListingReadiness {
  const missing: ReadinessItem[] = [];
  const need = (ok: boolean, step: StepId, field: string, message: string) => { if (!ok) missing.push({ step, field, message }); };

  need(draft.brandId !== null || filled(draft.customBrand), 1, "brand", "Elige la marca.");
  need(draft.modelId !== null || filled(draft.customModel), 1, "model", "Elige el modelo.");
  need(draft.year !== null, 1, "year", "Escribe el año.");
  need(draft.mileage !== null, 1, "mileage", "Escribe el kilometraje.");
  need(draft.priceMxn !== null && draft.priceMxn > 0, 1, "price", "Escribe el precio.");
  need(filled(draft.city) && filled(draft.stateRegion), 1, "location", "Escribe la ciudad y el estado.");
  need(filled(draft.transmission), 1, "transmission", "Elige la transmisión.");
  need(context.photoCount >= MIN_PHOTOS, 2, "photos",
    context.photoCount ? `Agrega ${MIN_PHOTOS - context.photoCount} ${MIN_PHOTOS - context.photoCount === 1 ? "foto más" : "fotos más"}; el mínimo es ${MIN_PHOTOS}.` : `Agrega al menos ${MIN_PHOTOS} fotos.`);
  const storyLength = draft.story.trim().length;
  need(storyLength >= MIN_STORY_LENGTH, 3, "story",
    storyLength ? `A la historia le faltan ${MIN_STORY_LENGTH - storyLength} caracteres.` : `Cuenta la historia del auto en al menos ${MIN_STORY_LENGTH} caracteres.`);
  need(draft.hasIssues !== null, 5, "hasIssues", "Responde si tiene problemas conocidos.");
  if (draft.hasIssues) need(cardsComplete(draft.flaws), 5, "flaws", "Describe al menos un problema conocido.");
  need(draft.hasMods !== null, 5, "hasMods", "Responde si tiene modificaciones.");
  if (draft.hasMods) need(cardsComplete(draft.mods), 5, "mods", "Describe al menos una modificación.");
  need(ATTESTATIONS.every(([key]) => draft.attestations[key]), 6, "attestations", "Acepta las cuatro declaraciones.");
  if (context.hasPublicUsername === false) missing.push({ step: 7, field: "username", message: "Elige tu nombre de usuario público en tu perfil." });
  return { ready: missing.length === 0, missing };
}

type ScoreItem = { points: number; earned: number; step: StepId; field: string; label: (points: number) => string };

/**
 * 60 puntos por los mínimos y 40 por lo recomendado. Cada sugerencia vale lo que falta de su renglón.
 * Las declaraciones cuentan porque un anuncio publicado siempre las tiene.
 */
function scoreItems(draft: PublishDraft, context: EvaluationContext): ScoreItem[] {
  const issuesDeclared = draft.hasIssues === false || (draft.hasIssues === true && cardsComplete(draft.flaws));
  const modsDeclared = draft.hasMods === false || (draft.hasMods === true && cardsComplete(draft.mods));
  const specs = [draft.engine, draft.fuelType, draft.bodyStyle, draft.drivetrain].filter(filled).length;
  const colors = (filled(draft.exteriorColor) ? 2 : 0) + (filled(draft.interiorColor) ? 1 : 0);
  const docs = (filled(draft.documentType) ? 3 : 0) + (draft.taxes && draft.taxes !== "unknown" ? 2 : 0);
  const plus = (text: string) => (points: number) => `+${points} si ${text}`;
  return [
    { points: 6, earned: (draft.brandId !== null || filled(draft.customBrand)) && (draft.modelId !== null || filled(draft.customModel)) ? 6 : 0, step: 1, field: "brand", label: plus("eliges marca y modelo") },
    { points: 4, earned: draft.year !== null ? 4 : 0, step: 1, field: "year", label: plus("escribes el año") },
    { points: 4, earned: draft.mileage !== null ? 4 : 0, step: 1, field: "mileage", label: plus("escribes el kilometraje") },
    { points: 4, earned: draft.priceMxn ? 4 : 0, step: 1, field: "price", label: plus("escribes el precio") },
    { points: 4, earned: filled(draft.city) && filled(draft.stateRegion) ? 4 : 0, step: 1, field: "location", label: plus("indicas dónde está") },
    { points: 3, earned: filled(draft.transmission) ? 3 : 0, step: 1, field: "transmission", label: plus("eliges la transmisión") },
    { points: 10, earned: context.photoCount >= MIN_PHOTOS ? 10 : 0, step: 2, field: "photos", label: plus(`subes ${MIN_PHOTOS} fotos`) },
    { points: 10, earned: draft.story.trim().length >= MIN_STORY_LENGTH ? 10 : 0, step: 3, field: "story", label: plus("cuentas su historia") },
    { points: 5, earned: issuesDeclared ? 5 : 0, step: 5, field: "hasIssues", label: plus("declaras los problemas conocidos") },
    { points: 5, earned: modsDeclared ? 5 : 0, step: 5, field: "hasMods", label: plus("declaras las modificaciones") },
    { points: 5, earned: ATTESTATIONS.every(([key]) => draft.attestations[key]) ? 5 : 0, step: 6, field: "attestations", label: plus("aceptas las declaraciones") },

    { points: 10, earned: draft.services.some((service) => filled(service.description)) ? 10 : 0, step: 4, field: "services", label: plus("agregas tus servicios") },
    { points: 6, earned: context.photoCount >= 12 ? 6 : 0, step: 2, field: "photos", label: plus("llegas a 12 fotos") },
    { points: 4, earned: specs, step: 1, field: "engine", label: plus("completas motor, combustible, carrocería y tracción") },
    { points: 3, earned: colors, step: 1, field: "exteriorColor", label: plus("agregas los colores") },
    { points: 4, earned: draft.ownershipHistory.trim().length >= 60 ? 4 : 0, step: 3, field: "ownershipHistory", label: plus("cuentas cómo llegó a ti") },
    { points: 2, earned: filled(draft.saleReason) ? 2 : 0, step: 3, field: "saleReason", label: plus("explicas por qué lo vendes") },
    { points: 5, earned: docs, step: 6, field: "documentType", label: plus("indicas la factura y las tenencias") },
    { points: 3, earned: draft.equipment.length >= 3 ? 3 : 0, step: 5, field: "equipment", label: plus("anotas 3 elementos de equipamiento") },
    { points: 3, earned: draft.videos.some((video) => filled(video.url)) ? 3 : 0, step: 5, field: "videos", label: plus("agregas un video") },
  ];
}

export function draftCompleteness(draft: PublishDraft, context: EvaluationContext): ListingCompleteness {
  const items = scoreItems(draft, context);
  const score = Math.round(items.reduce((sum, item) => sum + Math.min(item.earned, item.points), 0));
  const suggestions = items
    .filter((item) => item.earned < item.points)
    .map((item) => ({ step: item.step, field: item.field, points: item.points - item.earned, label: item.label(item.points - item.earned) }))
    .sort((a, b) => b.points - a.points || a.step - b.step);
  return { score: Math.min(100, score), suggestions };
}

export function evaluatePublishDraft(draft: PublishDraft, context: EvaluationContext) {
  return { readiness: draftReadiness(draft, context), completeness: draftCompleteness(draft, context) };
}

export function toKm(value: number | null, unit: MileageUnit) {
  if (value === null) return null;
  return unit === "mi" ? Math.round(value * KM_PER_MILE) : Math.round(value);
}

export function emptyPublishDraft(): PublishDraft {
  return {
    brandId: null, modelId: null, customBrand: "", customModel: "", categoryId: null, variant: "",
    year: null, mileage: null, mileageUnit: "km", priceMxn: null, city: "", stateRegion: "",
    transmission: "", bodyStyle: "", drivetrain: "", fuelType: "", engine: "", exteriorColor: "", interiorColor: "",
    story: "", ownedSince: "", knownOwners: "unknown", ownershipHistory: "", saleReason: "",
    services: [], maintenanceNotes: "", serviceHistoryLevel: "unknown",
    hasIssues: null, flaws: [], hasMods: null, mods: [], originality: "unknown", equipment: [], videos: [],
    documentType: "", origin: "", plates: "", taxes: "unknown", keys: "", vin: "",
    attestations: { attest_owner_authorized: false, attest_information_truthful: false, attest_modifications_and_issues_disclosed: false, attest_legal_documentation: false },
  };
}
