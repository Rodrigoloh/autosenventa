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
/** `photoIds`: hasta 4 fotos (BR-32, `listing_detail_photos`); `photoId` es la primera. */
export type PartCard = { id: string; category: PartCategory; description: string; photoId: string | null; photoIds?: string[] };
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
  /** Municipio INEGI elegido de la lista (BR-23). `city`/`stateRegion` llevan sus nombres oficiales para mostrar. */
  municipalityId: string;
  city: string;
  stateRegion: string;
  transmission: string;
  /** Velocidades de la caja (BR-30 `transmission_speeds`, 3–10). Opcional: no cuenta para envío ni puntaje. */
  transmissionSpeeds: number | null;
  bodyStyle: string;
  drivetrain: string;
  fuelType: string;
  engine: string;
  exteriorColor: string;
  interiorColor: string;
  /** BR-31 `listings.seat_material`; vacío = sin dato. */
  seatMaterial: string;
  /** BR-31 `listings.insurance_coverage`; solo con seguro vigente («yes»). */
  insuranceCoverage: string;

  story: string;
  ownedSince: string;
  knownOwners: string;
  ownershipHistory: string;
  saleReason: string;
  /** Para qué lo usas (BR-32, `listings.usage_history`). */
  usage: string;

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
  /** Verificación vehicular, tarjeta de circulación y seguro: "yes" | "no" | "na" | "". Puntúan en BR-28. */
  verification: string;
  circulationCard: string;
  insurance: string;
  attestations: Record<AttestationKey, boolean>;
};

/**
 * Contrato de BR-28 tal como lo define `docs/design/backend-requests.md` (rama backend/br28-product-contracts).
 * No cambiar estas formas: el adaptador real devolverá exactamente esto.
 */
export type ReadinessLevel = "required" | "recommended";
export type ContractReadinessItem = { key: string; label: string; level: ReadinessLevel; satisfied: boolean; hint: string | null };
export type ListingReadiness = { canSubmit: boolean; items: ContractReadinessItem[] };
export type CompletenessBreakdownItem = { key: string; label: string; points: number; earned: number; hint: string | null };
export type ListingCompleteness = { score: number; breakdown: CompletenessBreakdownItem[] };

export type ListingCompletenessAdapter = {
  getListingReadiness(listingId: string): Promise<ListingReadiness>;
  getListingCompleteness(listingId: string): Promise<ListingCompleteness>;
};

/**
 * Vista del asistente: cada faltante o sugerencia apunta a un paso y a un campo.
 * El contrato no trae paso ni campo; los deriva `READINESS_TARGETS` / `SCORE_TARGETS` a partir de `key`.
 */
export type WizardIssue = { key: string; step: StepId; field: string; message: string };
export type WizardSuggestion = { key: string; step: StepId; field: string; points: number; label: string };

/** Claves de obligatorios que propone el asistente a BR-28 (el contrato todavía no las fija). */
export const READINESS_TARGETS: Record<string, { step: StepId; field: string }> = {
  brand: { step: 1, field: "brand" },
  model: { step: 1, field: "model" },
  year: { step: 1, field: "year" },
  mileage: { step: 1, field: "mileage" },
  price: { step: 1, field: "price" },
  location: { step: 1, field: "location" },
  transmission: { step: 1, field: "transmission" },
  photos: { step: 2, field: "photos" },
  story: { step: 3, field: "story" },
  knownIssuesAnswer: { step: 5, field: "hasIssues" },
  knownIssuesRows: { step: 5, field: "flaws" },
  modificationsAnswer: { step: 5, field: "hasMods" },
  modificationsRows: { step: 5, field: "mods" },
  attestations: { step: 6, field: "attestations" },
  publicUsername: { step: 7, field: "username" },
};

/** Claves del desglose de BR-28 → campo del asistente y frase de la sugerencia («+N si …»). */
export const SCORE_TARGETS: Record<string, { step: StepId; field: string; phrase: string }> = {
  datedServices: { step: 4, field: "services", phrase: "agregas tus servicios con fecha" },
  serviceReceipts: { step: 4, field: "services", phrase: "indicas que tienes comprobantes" },
  legalStatus: { step: 6, field: "documentType", phrase: "completas factura, origen, emplacado, tenencias y verificación" },
  documents: { step: 6, field: "circulationCard", phrase: "indicas tarjeta de circulación y seguro" },
  engine: { step: 1, field: "engine", phrase: "describes el motor" },
  drivetrain: { step: 1, field: "drivetrain", phrase: "eliges la tracción" },
  colors: { step: 1, field: "exteriorColor", phrase: "agregas los colores" },
  photos: { step: 2, field: "photos", phrase: "etiquetas las seis tomas clave" },
  extraShots: { step: 2, field: "photos", phrase: "agregas trasera ¾ y cajuela" },
  video: { step: 5, field: "videos", phrase: "agregas un video" },
  defects: { step: 5, field: "hasIssues", phrase: "detallas los problemas conocidos" },
  modifications: { step: 5, field: "hasMods", phrase: "detallas las modificaciones" },
};

/** Faltantes obligatorios del contrato, en el orden en que los devolvió, con su paso y campo. */
export function wizardIssues(readiness: ListingReadiness): WizardIssue[] {
  return readiness.items.filter((item) => item.level === "required" && !item.satisfied).map((item) => {
    const target = READINESS_TARGETS[item.key] ?? { step: 7 as StepId, field: item.key };
    return { key: item.key, ...target, message: item.hint ?? item.label };
  });
}

/** Sugerencias a partir del desglose: lo que falta de cada componente, de la más valiosa a la menor. */
export function wizardSuggestions(completeness: ListingCompleteness): WizardSuggestion[] {
  return completeness.breakdown.filter((item) => item.earned < item.points).map((item) => {
    const target = SCORE_TARGETS[item.key];
    const points = item.points - item.earned;
    return { key: item.key, step: target?.step ?? 7, field: target?.field ?? item.key, points,
      label: `+${points} si ${target?.phrase ?? (item.hint ?? item.label).toLowerCase()}` };
  }).sort((a, b) => b.points - a.points || a.step - b.step);
}

export type EvaluationContext = {
  /** Fotos finalizadas, sin las que están en proceso de eliminarse. */
  photoCount: number;
  hasVerifiedVideo?: boolean;
  shots?: readonly (string|null)[];
  /** Sin username público el servidor no acepta el envío. */
  hasPublicUsername?: boolean;
  /** Hoy, para descartar servicios con fecha futura. */
  today?: string;
  weights?: Partial<typeof DEFAULT_RECOMMENDED_WEIGHTS>;
  taxonomy?: { brand: boolean; model: boolean };
};

const filled = (value: string | null | undefined) => (value ?? "").trim().length > 0;
const cardsComplete = (cards: PartCard[]) => cards.length > 0 && cards.every((card) => filled(card.description));
const answered = (value: string) => filled(value) && value !== "unknown";

/** Simulación de `getListingReadiness` sobre el borrador. Mismas reglas que «Obligatorio para enviar» de BR-28. */
export function draftReadiness(draft: PublishDraft, context: EvaluationContext): ListingReadiness {
  const items: ContractReadinessItem[] = [];
  const required = (key: string, label: string, satisfied: boolean, hint: string) => items.push({ key, label, level: "required", satisfied, hint: satisfied ? null : hint });
  const photosLeft = MIN_PHOTOS - context.photoCount;
  const storyLength = [...draft.story.trim()].length;

  required("brand", "Marca", context.taxonomy?.brand ?? (draft.brandId !== null || filled(draft.customBrand)), "Elige la marca.");
  required("model", "Modelo", context.taxonomy?.model ?? (filled(draft.customModel) || (!filled(draft.customBrand) && draft.modelId !== null)), "Elige el modelo.");
  required("year", "Año", draft.year !== null, "Escribe el año.");
  required("mileage", "Kilometraje", draft.mileage !== null, "Escribe el kilometraje.");
  required("price", "Precio", draft.priceMxn !== null && draft.priceMxn > 0, "Escribe el precio.");
  required("location", "Ubicación", /^\d{5}$/.test(draft.municipalityId), "Elige tu municipio de la lista.");
  required("transmission", "Transmisión", filled(draft.transmission), "Elige la transmisión.");
  required("photos", "Seis fotos", photosLeft <= 0,
    context.photoCount ? `Agrega ${photosLeft} ${photosLeft === 1 ? "foto más" : "fotos más"}; el mínimo es ${MIN_PHOTOS}.` : `Agrega al menos ${MIN_PHOTOS} fotos.`);
  required("story", "Historia", storyLength >= MIN_STORY_LENGTH,
    storyLength ? `A la historia le faltan ${MIN_STORY_LENGTH - storyLength} caracteres.` : `Cuenta la historia del auto en al menos ${MIN_STORY_LENGTH} caracteres.`);
  required("knownIssuesAnswer", "¿Problemas conocidos?", draft.hasIssues !== null && (draft.hasIssues || !draft.flaws.length), "Responde si tiene problemas conocidos.");
  if (draft.hasIssues) required("knownIssuesRows", "Problemas conocidos", cardsComplete(draft.flaws), "Describe al menos un problema conocido.");
  required("modificationsAnswer", "¿Modificaciones?", draft.hasMods !== null && (draft.hasMods || !draft.mods.length), "Responde si tiene modificaciones.");
  if (draft.hasMods) required("modificationsRows", "Modificaciones", draft.mods.length > 0, "Describe al menos una modificación.");
  required("attestations", "Declaraciones", ATTESTATIONS.every(([key]) => draft.attestations[key]), "Acepta las cuatro declaraciones.");
  if (context.hasPublicUsername === false) required("publicUsername", "Nombre de usuario", false, "Elige tu nombre de usuario público en tu perfil.");
  return { canSubmit: items.every((item) => item.key === "publicUsername" || item.satisfied), items };
}

export const DEFAULT_RECOMMENDED_WEIGHTS = {
  "datedServices": 8,
  "serviceReceipts": 5,
  "legalStatus": 10,
  "documents": 6,
  "engine": 5,
  "drivetrain": 3,
  "colors": 3,
  "photos": 8,
  "extraShots": 2,
  "video": 4,
  "defects": 3,
  "modifications": 3
};
const MINIMUM_POINTS: Record<string,number> = {
  "brand": 3,
  "model": 3,
  "year": 3,
  "mileage": 3,
  "price": 3,
  "location": 3,
  "transmission": 3,
  "minimumPhotos": 7,
  "story": 6,
  "knownIssuesAnswer": 3,
  "modificationsAnswer": 3
};

/**
 * Tomas que cuentan para el puntaje de fotos (BR-32): las seis clave (cualquier lateral cumple «Lateral») y las
 * categorías recomendadas distintas (el segundo lateral cuenta como una). El asistente muestra estos mismos conteos.
 */
export function conteoTomas(shots: readonly (string | null)[]) {
  const set = new Set(shots);
  const lateral = set.has("lateral_izq") || set.has("lateral_der");
  const clave = ["frente34", "trasera34", "asientos_del", "tablero", "motor"].filter((k) => set.has(k)).length + (lateral ? 1 : 0);
  const recomendadas = ["frente", "trasera", "asientos_tras", "cajuela", "rines", "llantas", "abajo"].filter((k) => set.has(k)).length + (set.has("lateral_izq") && set.has("lateral_der") ? 1 : 0);
  return { clave, recomendadas };
}

export function draftCompleteness(draft: PublishDraft, context: EvaluationContext): ListingCompleteness {
  const today = context.today ?? new Date().toISOString().slice(0, 10);
  const valid = draft.services.filter((service) => filled(service.description) && filled(service.date) && service.date <= today);
  const distinct = new Set(valid.map((service) => `${service.date}|${service.description.trim().toLowerCase()}`)).size;
  const legal = [draft.documentType, draft.origin, draft.plates, draft.taxes, draft.verification].filter(answered).length;
  const component = (key: string, label: string, points: number, earned: number, hint: string): CompletenessBreakdownItem =>
    ({ key, label, points, earned: Math.max(0, Math.min(points, earned)), hint: earned >= points ? null : hint });
  const weights = { ...DEFAULT_RECOMMENDED_WEIGHTS, ...context.weights };
  const required = draftReadiness(draft, context).items;
  const breakdown: CompletenessBreakdownItem[] = required.flatMap(item => {
    const key = item.key === "photos" ? "minimumPhotos" : item.key;
    const points = MINIMUM_POINTS[key];
    if (!points) return [];
    const rows = required.find(r => r.key === (key === "knownIssuesAnswer" ? "knownIssuesRows" : key === "modificationsAnswer" ? "modificationsRows" : ""));
    return [component(key, item.label, points, item.satisfied && (rows?.satisfied ?? true) ? points : 0, item.hint ?? rows?.hint ?? "Completa el campo.")];
  });
  const { clave, recomendadas } = conteoTomas(context.shots ?? []);
  const keyPhotos = clave === 6;
  const recommendedPhotos = recomendadas;
  breakdown.push(
    component("datedServices", "Servicios con fecha", weights.datedServices, (distinct >= 2 ? weights.datedServices : distinct === 1 ? Math.floor(weights.datedServices * 2 / 3) : 0), "Agrega servicios con fecha y descripción."),
    component("serviceReceipts", "Comprobantes de servicio", weights.serviceReceipts + weights.video, Math.floor((weights.serviceReceipts + weights.video) * (valid.some((service) => service.hasProof) ? 10 : 0) / 10), "Indica si tienes comprobante de algún servicio."),
    component("legalStatus", "Situación legal", weights.legalStatus, Math.floor(weights.legalStatus * (legal * 2) / 10), "Completa factura, origen, emplacado, tenencias y verificación."),
    component("documents", "Documentación declarada", weights.documents, Math.floor(weights.documents * ((answered(draft.circulationCard) ? 5 : 0) + (answered(draft.insurance) ? 5 : 0)) / 10), "Indica tarjeta de circulación y seguro."),
    component("engine", "Motor", weights.engine, Math.floor(weights.engine * (filled(draft.engine) ? 10 : 0) / 10), "Describe el motor."),
    component("drivetrain", "Tracción", weights.drivetrain, Math.floor(weights.drivetrain * (filled(draft.drivetrain) ? 5 : 0) / 5), "Elige la tracción."),
    component("colors", "Colores", weights.colors, Math.floor(weights.colors * ((filled(draft.exteriorColor) ? 3 : 0) + (filled(draft.interiorColor) ? 2 : 0)) / 5), "Agrega los colores."),
    component("photos", "Tomas clave", 8, keyPhotos ? 8 : 0, "Etiqueta las seis tomas clave."),
    component("extraShots", "Tomas recomendadas", 2, keyPhotos && recommendedPhotos >= 4 ? 2 : 0, "Agrega cuatro tomas recomendadas distintas."),
    component("video", "Video adicional", weights.video, context.hasVerifiedVideo ? weights.video : 0, "Sube un video para sumar puntos extra."),
    component("defects", "Detalle de problemas", weights.defects, (draft.hasIssues === false || (draft.hasIssues === true && cardsComplete(draft.flaws)) ? weights.defects : 0), "Responde y detalla los problemas conocidos."),
    component("modifications", "Detalle de modificaciones", weights.modifications, (draft.hasMods === false || (draft.hasMods === true && cardsComplete(draft.mods)) ? weights.modifications : 0), "Responde y detalla las modificaciones."),
  );
  return { score: Math.min(100, breakdown.reduce((sum, item) => sum + item.earned, 0)), breakdown };
}

export function evaluatePublishDraft(draft: PublishDraft, context: EvaluationContext) {
  const readiness = draftReadiness(draft, context);
  const completeness = draftCompleteness(draft, context);
  return { readiness, completeness, canSubmit: readiness.canSubmit, issues: wizardIssues(readiness), suggestions: wizardSuggestions(completeness) };
}

export function toKm(value: number | null, unit: MileageUnit) {
  if (value === null) return null;
  return unit === "mi" ? Math.round(value * KM_PER_MILE) : Math.round(value);
}

export function emptyPublishDraft(): PublishDraft {
  return {
    brandId: null, modelId: null, customBrand: "", customModel: "", categoryId: null, variant: "",
    year: null, mileage: null, mileageUnit: "km", priceMxn: null, municipalityId: "", city: "", stateRegion: "",
    transmission: "", transmissionSpeeds: null, bodyStyle: "", drivetrain: "", fuelType: "", engine: "", exteriorColor: "", interiorColor: "",
    seatMaterial: "", insuranceCoverage: "",
    story: "", ownedSince: "", knownOwners: "unknown", ownershipHistory: "", saleReason: "", usage: "",
    services: [], maintenanceNotes: "", serviceHistoryLevel: "unknown",
    hasIssues: null, flaws: [], hasMods: null, mods: [], originality: "unknown", equipment: [], videos: [],
    documentType: "", origin: "", plates: "", taxes: "unknown", keys: "", vin: "", verification: "", circulationCard: "", insurance: "",
    attestations: { attest_owner_authorized: false, attest_information_truthful: false, attest_modifications_and_issues_disclosed: false, attest_legal_documentation: false },
  };
}
