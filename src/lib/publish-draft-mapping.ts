import {
  emptyPublishDraft, PART_CATEGORIES, PART_LABEL, toKm,
  type PartCard, type PartCategory, type PublishDraft, type ServiceCard,
} from "@/lib/listing-completeness";

/**
 * Traducción entre las tablas actuales y el borrador del asistente.
 * Mientras llega BR-28, «¿Tiene problemas conocidos?» y «¿Tiene modificaciones?» se guardan en los textos
 * `known_issues` y `modifications` («Ninguno» / «Sin modificaciones» o un renglón por tarjeta), que es lo
 * que hoy revisa el servidor. Las tarjetas van además a `listing_flaws` y `listing_modifications`.
 */

type Row = Record<string, unknown>;
export type ListingRow = Row & { id: string };
export type RichRows = {
  ownership: Row | null;
  documentation: Row | null;
  equipment: Row[];
  modifications: Row[];
  flaws: Row[];
  services: Row[];
  videos: Row[];
};

export const NO_ISSUES_TEXT = "Ninguno";
export const NO_MODS_TEXT = "Sin modificaciones";
const NEGATIVE = new Set(["ninguno", "ninguna", "no", "sin problemas", "sin problemas conocidos", "sin modificaciones", "original", "n/a"]);

/** Los defectos se guardan con las categorías de `listing_flaws`; el título conserva el tipo elegido. */
const FLAW_CATEGORY: Record<PartCategory, string> = {
  engine: "mechanical", suspension: "mechanical", brakes: "mechanical", exhaust: "mechanical", drivetrain: "mechanical",
  wheels: "exterior", body: "exterior", interior: "interior", electronics: "electrical", other: "other",
};
const FROM_FLAW: Record<string, PartCategory> = { mechanical: "engine", exterior: "body", cosmetic: "body", interior: "interior", electrical: "electronics", other: "other" };
const PART_BY_LABEL = new Map<string, PartCategory>(PART_CATEGORIES.map(([key, label]) => [label.toLowerCase(), key]));
const isPart = (value: unknown): value is PartCategory => PART_CATEGORIES.some(([key]) => key === value);

const text = (value: unknown) => typeof value === "string" ? value : "";
const num = (value: unknown) => value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Number(value);
const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2));

function declared(value: unknown, cards: number): boolean | null {
  const clean = text(value).trim().toLowerCase();
  if (cards > 0) return true;
  if (!clean) return null;
  return NEGATIVE.has(clean.replace(/[.¡!]/g, "")) ? false : true;
}

/** Respuesta de documentación: «unknown» se muestra como sin responder. */
const answer = (value: unknown) => { const v = typeof value === "string" ? value : ""; return v === "unknown" ? "" : v; };

export function draftFromRows(listing: ListingRow, rich: RichRows): PublishDraft {
  const draft = emptyPublishDraft();
  const o = rich.ownership ?? {};
  const d = rich.documentation ?? {};
  const flaws: PartCard[] = rich.flaws.map((row) => ({
    id: text(row.id) || newId(),
    category: PART_BY_LABEL.get(text(row.title).toLowerCase()) ?? FROM_FLAW[text(row.category)] ?? "other",
    description: text(row.description),
    photoId: text(row.photo_id) || null,
  }));
  const mods: PartCard[] = rich.modifications.map((row) => ({
    id: text(row.id) || newId(),
    category: isPart(row.category) ? row.category : "other",
    description: [PART_BY_LABEL.has(text(row.name).toLowerCase()) ? "" : text(row.name), text(row.description)].filter(Boolean).join(". "),
    photoId: null,
  }));
  const hasIssues = declared(listing.known_issues, flaws.length);
  const hasMods = declared(listing.modifications, mods.length);
  // Texto libre de antes del asistente: se vuelve una tarjeta para no perderlo.
  if (hasIssues && !flaws.length) flaws.push({ id: newId(), category: "other", description: text(listing.known_issues), photoId: null });
  if (hasMods && !mods.length) mods.push({ id: newId(), category: "other", description: text(listing.modifications), photoId: null });
  const keys = num(d.keys_count);
  const month = num(o.owned_since_month);
  const year = num(o.owned_since_year);

  return {
    ...draft,
    brandId: num(listing.brand_id),
    modelId: num(listing.model_id),
    categoryId: num(listing.category_id),
    variant: text(listing.variant),
    year: num(listing.year),
    mileage: num(listing.mileage_km),
    priceMxn: num(listing.price_mxn),
    city: text(listing.city),
    stateRegion: text(listing.state_region),
    transmission: text(listing.transmission),
    bodyStyle: text(listing.body_style),
    drivetrain: text(listing.drivetrain),
    fuelType: text(listing.fuel_type),
    engine: text(listing.engine),
    exteriorColor: text(listing.exterior_color),
    interiorColor: text(listing.interior_color),
    story: text(listing.owner_description),
    ownershipHistory: text(listing.ownership_history),
    saleReason: text(listing.sale_reason),
    maintenanceNotes: text(listing.maintenance_history),
    ownedSince: year ? `${year}-${String(month ?? 1).padStart(2, "0")}` : "",
    knownOwners: text(o.known_owner_count) || "unknown",
    originality: text(o.originality_status) || "unknown",
    vin: text(o.vin),
    services: rich.services.map((row): ServiceCard => ({
      id: text(row.id) || newId(),
      date: text(row.service_date).slice(0, 10),
      mileage: num(row.mileage_km),
      unit: "km",
      description: text(row.description),
      hasProof: row.document_available === true,
      proofName: null,
    })),
    serviceHistoryLevel: text(d.service_history_level) || "unknown",
    hasIssues, flaws, hasMods, mods,
    equipment: rich.equipment.map((row) => text(row.name)).filter(Boolean),
    videos: rich.videos.map((row) => ({ id: text(row.id) || newId(), type: text(row.type) || "walkaround", url: text(row.external_url) })),
    documentType: text(d.document_type),
    taxes: text(d.taxes_current) || "unknown",
    verification: answer(d.emissions_status),
    circulationCard: answer(d.registration_card),
    insurance: answer(d.insurance_current),
    keys: keys === null ? "" : keys >= 3 ? "3+" : String(keys),
  };
}

const partLine = (card: PartCard) => `${PART_LABEL[card.category]}: ${card.description.trim()}`;

/** Campos de `listings` como los espera `listingDraftSchema` (todo en texto, vacío = sin dato). */
export function listingFormValues(draft: PublishDraft): Record<string, string> {
  const s = (value: string | number | null | undefined) => value === null || value === undefined ? "" : String(value);
  return {
    category_id: s(draft.categoryId),
    brand_id: s(draft.brandId),
    model_id: s(draft.modelId),
    variant: draft.variant,
    year: s(draft.year),
    city: draft.city,
    state_region: draft.stateRegion,
    price_mxn: s(draft.priceMxn),
    mileage_km: s(toKm(draft.mileage, draft.mileageUnit)),
    exterior_color: draft.exteriorColor,
    interior_color: draft.interiorColor,
    body_style: draft.bodyStyle,
    transmission: draft.transmission,
    drivetrain: draft.drivetrain,
    fuel_type: draft.fuelType,
    engine: draft.engine,
    owner_description: draft.story,
    ownership_history: draft.ownershipHistory,
    maintenance_history: draft.maintenanceNotes,
    modifications: draft.hasMods === null ? "" : draft.hasMods ? draft.mods.filter((card) => card.description.trim()).map(partLine).join("\n") : NO_MODS_TEXT,
    known_issues: draft.hasIssues === null ? "" : draft.hasIssues ? draft.flaws.filter((card) => card.description.trim()).map(partLine).join("\n") : NO_ISSUES_TEXT,
    sale_reason: draft.saleReason,
  };
}

/** Carga para `save_listing_rich`. Reemplaza todas las secciones; las que el asistente no edita llegan en `keep`. */
export function richPayload(listingId: string, draft: PublishDraft, keep: { documentation: Row | null; includedItems: Row[]; photoIds: Set<string> }) {
  const [year, month] = draft.ownedSince ? draft.ownedSince.split("-").map(Number) : [null, null];
  const vin = draft.vin.replace(/[^a-z0-9]/gi, "").toUpperCase();
  const previousDocs = keep.documentation ?? {};
  const keys = draft.keys === "3+" ? 3 : num(draft.keys);
  return {
    listing_ownership_details: [{
      listing_id: listingId,
      owned_since_month: month || null,
      owned_since_year: year || null,
      known_owner_count: draft.knownOwners || "unknown",
      ownership_notes: null,
      originality_status: draft.originality || "unknown",
      vin: /^[A-HJ-NPR-Z0-9]{17}$/.test(vin) ? vin : null,
    }],
    listing_documentation: [{
      listing_id: listingId,
      document_type: draft.documentType || null,
      taxes_current: draft.taxes || "unknown",
      registration_card: draft.circulationCard || "unknown",
      emissions_status: draft.verification || "unknown",
      insurance_current: draft.insurance || "unknown",
      keys_count: keys,
      owners_manual: text(previousDocs.owners_manual) || "unknown",
      service_history_level: draft.serviceHistoryLevel || "unknown",
    }],
    listing_equipment: draft.equipment.map((name, sort_order) => ({ listing_id: listingId, name: name.slice(0, 120), sort_order })),
    listing_included_items: keep.includedItems.map((row, sort_order) => ({ listing_id: listingId, name: text(row.name), description: text(row.description) || null, sort_order })),
    listing_modifications: (draft.hasMods ? draft.mods : []).filter((card) => card.description.trim()).map((card, sort_order) => ({
      listing_id: listingId, category: card.category, name: PART_LABEL[card.category], description: card.description.trim(), sort_order,
    })),
    listing_flaws: (draft.hasIssues ? draft.flaws : []).filter((card) => card.description.trim()).map((card, sort_order) => ({
      listing_id: listingId, category: FLAW_CATEGORY[card.category], title: PART_LABEL[card.category], description: card.description.trim(),
      photo_id: card.photoId && keep.photoIds.has(card.photoId) ? card.photoId : null, sort_order,
    })),
    listing_service_records: draft.services.filter((service) => service.description.trim()).map((service, sort_order) => ({
      listing_id: listingId,
      service_date: /^\d{4}-\d{2}-\d{2}$/.test(service.date) ? service.date : null,
      mileage_km: toKm(service.mileage, service.unit),
      description: service.description.trim().slice(0, 200),
      document_available: service.hasProof,
      sort_order,
    })),
    listing_videos: draft.videos.filter((video) => video.url.trim()).slice(0, 3).map((video, sort_order) => ({
      listing_id: listingId, type: video.type || "other", external_url: video.url.trim(), sort_order, status: "ready",
    })),
  };
}
