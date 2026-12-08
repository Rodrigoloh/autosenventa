import {
  emptyPublishDraft, PART_CATEGORIES, PART_LABEL, toKm,
  type PartCard, type PartCategory, type PublishDraft, type ServiceCard,
} from "@/lib/br28-draft";

/**
 * Traducción entre las tablas de BR-28 y el borrador del asistente (docs/BR28_CONTRATO_CC.md).
 * «¿Problemas conocidos?» y «¿Modificaciones?» se guardan en `has_known_issues` / `has_modifications`
 * (true, false o null) y nunca se deducen del texto legado. Los textos `known_issues` / `modifications`
 * se siguen escribiendo como resumen legible de las tarjetas.
 */

type Row = Record<string, unknown>;
export type ListingRow = Row & { id: string };
export type RichRows = {
  /** Servicios que ya tienen comprobante privado adjunto (`listing_service_receipts.service_id`). */
  receipts?: string[];
  ownership: Row | null;
  documentation: Row | null;
  equipment: Row[];
  modifications: Row[];
  flaws: Row[];
  services: Row[];
  videos: Row[];
  /** `listing_detail_photos` (BR-32): flaw_id o modification_id → media_id, en orden. */
  detailPhotos?: Row[];
};

export const NO_ISSUES_TEXT = "Ninguno";
export const NO_MODS_TEXT = "Sin modificaciones";
/** Defectos guardados antes de BR-28 con las seis categorías anteriores. */
const FROM_FLAW: Record<string, PartCategory> = { mechanical: "engine", exterior: "body", cosmetic: "body", interior: "interior", electrical: "electronics", other: "other" };
const PART_BY_LABEL = new Map<string, PartCategory>(PART_CATEGORIES.map(([key, label]) => [label.toLowerCase(), key]));
const isPart = (value: unknown): value is PartCategory => PART_CATEGORIES.some(([key]) => key === value);

const text = (value: unknown) => typeof value === "string" ? value : "";
const num = (value: unknown) => value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Number(value);
const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2));

const flag = (value: unknown) => typeof value === "boolean" ? value : null;

/** Origen del paso 6 ↔ `listing_documentation.legal_origin`. */
export const LEGAL_ORIGINS = [["national", "Nacional"], ["legalized_import", "Importado legalizado"], ["regularized", "Regularizado"]] as const;
const isOrigin = (value: unknown) => LEGAL_ORIGINS.some(([key]) => key === value);

/** Respuesta de documentación: «unknown» se muestra como sin responder. */
const answer = (value: unknown) => { const v = typeof value === "string" ? value : ""; return v === "unknown" ? "" : v; };

export function draftFromRows(listing: ListingRow, rich: RichRows): PublishDraft {
  const draft = emptyPublishDraft();
  const o = rich.ownership ?? {};
  const d = rich.documentation ?? {};
  const fotos = (columna: "flaw_id" | "modification_id", id: unknown) => (rich.detailPhotos ?? []).filter((row) => row[columna] === id).map((row) => text(row.media_id));
  const flaws: PartCard[] = rich.flaws.map((row) => ({
    id: text(row.id) || newId(),
    category: isPart(row.category) ? row.category : PART_BY_LABEL.get(text(row.title).toLowerCase()) ?? FROM_FLAW[text(row.category)] ?? "other",
    description: text(row.description),
    photoIds: fotos("flaw_id", row.id),
    photoId: fotos("flaw_id", row.id)[0] ?? (text(row.photo_id) || null),
  }));
  const mods: PartCard[] = rich.modifications.map((row) => ({
    id: text(row.id) || newId(),
    category: isPart(row.category) ? row.category : "other",
    description: [PART_BY_LABEL.has(text(row.name).toLowerCase()) ? "" : text(row.name), text(row.description)].filter(Boolean).join(". "),
    photoIds: fotos("modification_id", row.id),
    photoId: fotos("modification_id", row.id)[0] ?? null,
  }));
  const hasIssues = flag(listing.has_known_issues);
  const hasMods = flag(listing.has_modifications);
  const receipts = new Set(rich.receipts ?? []);
  const keys = num(d.keys_count);
  const month = num(o.owned_since_month);
  const year = num(o.owned_since_year);

  return {
    ...draft,
    brandId: text(listing.brand_text) ? null : num(listing.brand_id),
    modelId: text(listing.brand_text) || text(listing.model_text) ? null : num(listing.model_id),
    customBrand: text(listing.brand_text),
    customModel: text(listing.model_text),
    categoryId: num(listing.category_id),
    variant: text(listing.variant),
    year: num(listing.year),
    mileage: num(listing.mileage_km),
    priceMxn: num(listing.price_mxn),
    city: text(listing.city),
    stateRegion: text(listing.state_region),
    transmission: text(listing.transmission),
    transmissionSpeeds: num(listing.transmission_speeds),
    bodyStyle: text(listing.body_style),
    drivetrain: text(listing.drivetrain),
    fuelType: text(listing.fuel_type),
    engine: text(listing.engine),
    exteriorColor: text(listing.exterior_color),
    interiorColor: text(listing.interior_color),
    seatMaterial: text(listing.seat_material),
    insuranceCoverage: text(listing.insurance_coverage),
    story: text(listing.owner_description),
    ownershipHistory: text(listing.ownership_history),
    saleReason: text(listing.sale_reason),
    usage: text(listing.usage_history),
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
      // El archivo vive en el almacenamiento privado; aquí solo se marca que existe.
      proofName: receipts.has(text(row.id)) ? "Comprobante adjunto" : null,
    })),
    serviceHistoryLevel: text(d.service_history_level) || "unknown",
    hasIssues, flaws, hasMods, mods,
    equipment: rich.equipment.map((row) => text(row.name)).filter(Boolean),
    videos: rich.videos.map((row) => ({ id: text(row.id) || newId(), type: text(row.type) || "walkaround", url: text(row.external_url) })),
    documentType: text(d.document_type),
    origin: isOrigin(d.legal_origin) ? text(d.legal_origin) : "",
    plates: text(d.registration_region),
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
    // Texto libre sustituye al id: el servidor limpia el id y lo normaliza al aprobar.
    brand_id: draft.customBrand.trim() ? "" : s(draft.brandId),
    model_id: draft.customBrand.trim() || draft.customModel.trim() ? "" : s(draft.modelId),
    brand_text: draft.customBrand.trim(),
    model_text: draft.customModel.trim(),
    variant: draft.variant,
    year: s(draft.year),
    city: draft.city,
    state_region: draft.stateRegion,
    price_mxn: s(draft.priceMxn),
    mileage_km: s(toKm(draft.mileage, draft.mileageUnit)),
    exterior_color: draft.exteriorColor,
    interior_color: draft.interiorColor,
    seat_material: draft.seatMaterial,
    // Sin seguro vigente la cobertura se limpia; con seguro, el guardado la escribe después de la documentación.
    insurance_coverage: draft.insurance === "yes" ? draft.insuranceCoverage : "",
    body_style: draft.bodyStyle,
    transmission: draft.transmission,
    transmission_speeds: s(draft.transmissionSpeeds),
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
  // Fotos de un detalle (0–4, BR-32): solo IDs de la galería de este anuncio; `photo_ids` reemplaza la lista.
  const photoIds = (card: PartCard) => [...new Set(card.photoIds?.length ? card.photoIds : card.photoId ? [card.photoId] : [])].filter((id) => keep.photoIds.has(id)).slice(0, 4);
  return {
    has_known_issues: draft.hasIssues,
    has_modifications: draft.hasMods,
    usage_history: draft.usage.trim() || null,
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
      legal_origin: isOrigin(draft.origin) ? draft.origin : null,
      registration_region: draft.plates.trim().slice(0, 100) || null,
      document_type: draft.documentType || null,
      taxes_current: draft.taxes || "unknown",
      registration_card: draft.circulationCard || "unknown",
      emissions_status: draft.verification || "unknown",
      insurance_current: draft.insurance || "unknown",
      keys_count: keys,
      owners_manual: text(previousDocs.owners_manual) || "unknown",
      service_history_level: draft.serviceHistoryLevel || "unknown",
    }],
    listing_equipment: draft.equipment.map((name, sort_order) => ({ listing_id: listingId, name: name.trim(), sort_order })),
    listing_included_items: keep.includedItems.map((row, sort_order) => ({ listing_id: listingId, name: text(row.name), description: text(row.description) || null, sort_order })),
    listing_modifications: (draft.hasMods ? draft.mods : []).filter((card) => card.description.trim()).map((card, sort_order) => ({
      id: isUuid(card.id) ? card.id : undefined, listing_id: listingId, category: card.category, name: PART_LABEL[card.category], description: card.description.trim(), sort_order,
      photo_ids: photoIds(card),
    })),
    listing_flaws: (draft.hasIssues ? draft.flaws : []).filter((card) => card.description.trim()).map((card, sort_order) => ({
      id: isUuid(card.id) ? card.id : undefined, listing_id: listingId, category: card.category, title: PART_LABEL[card.category], description: card.description.trim(),
      photo_ids: photoIds(card), sort_order,
    })),
    // El UUID se conserva entre guardados para no perder el comprobante adjunto. Las filas omitidas se retiran.
    listing_service_records: draft.services.filter((service) => service.description.trim()).map((service, sort_order) => ({
      id: isUuid(service.id) ? service.id : undefined,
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
