// Presentación del detalle público. Solo transforma lo que ya devuelven las consultas: no estima ni inventa datos.
import type { VisitChecklistItem } from "@/components/patterns/visit-checklist";
import {
  DECLARED_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
  FLAW_CATEGORY_LABELS,
  MODIFICATION_CATEGORY_LABELS,
  ORIGINALITY_LABELS,
  SERVICE_HISTORY_LABELS,
  VIDEO_TYPE_LABELS,
} from "@/lib/listing-labels";
import type { TimelineEvent } from "@/lib/timeline";

export type PublicListing = {
  publishedAt: string | null; updatedAt: string | null;
  id: string; title: string; folio?: string | null; year: number | null; variant: string | null; price_mxn: number | string | null;
  mileage_km: number | null; city: string | null; state_region: string | null; exterior_color: string | null;
  interior_color: string | null; body_style: string | null; transmission: string | null; drivetrain: string | null;
  fuel_type: string | null; engine: string | null; owner_description: string | null; ownership_history: string | null;
  maintenance_history: string | null; modifications: string | null; known_issues: string | null; sale_reason: string | null;
  brand_name: string | null; model_name: string | null; owner_username: string;
};

export type RichListingData = {
  ownership_history?: string | null; sale_reason?: string | null; usage_history?: string | null;
  ownership: null | { ownedSinceMonth: number | null; ownedSinceYear: number | null; knownOwnerCount: string; ownershipNotes: string | null; originalityStatus: string; vinMasked: string | null };
  documentation: null | Record<string, string | number | boolean | null>;
  equipment: Array<{ id: string; name: string; category: string | null }>;
  modifications: Array<{ id: string; category: string; name: string; description: string | null; photo_ids?: string[] }>;
  flaws: Array<{ id: string; category: string; title: string; description: string; photo_id: string | null; photo_ids?: string[] }>;
  serviceRecords: Array<{ id: string; service_date: string | null; mileage_km: number | null; description: string; document_available: boolean }>;
  includedItems: Array<{ id: string; name: string; description: string | null; photo_ids?: string[] }>;
  videos: Array<{ id: string; type: string; external_url: string | null; duration_seconds: number | null }>;
};

export const EMPTY_RICH: RichListingData = {
  ownership: null, documentation: null, equipment: [], modifications: [], flaws: [], serviceRecords: [], includedItems: [], videos: [],
};

export type OwnerText = { label: string; body: string };

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

const text = (value: string | null | undefined) => (value?.trim() ? value.trim() : null);
const formatKm = (value: number) => `${new Intl.NumberFormat("es-MX").format(value)} km`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** Solo códigos con significado; «sin especificar» se trata como dato faltante. */
const known = (labels: Record<string, string>, value: unknown) => {
  const code = value == null ? "" : String(value);
  return code && code !== "unknown" ? labels[code] ?? code : null;
};

export function videoEmbed(url: string) {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) return `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}`;
    if (u.hostname.includes("youtube.com")) return `https://www.youtube-nocookie.com/embed/${u.searchParams.get("v") ?? ""}`;
    if (u.hostname.includes("vimeo.com")) return `https://player.vimeo.com/video/${u.pathname.split("/").filter(Boolean).at(-1)}`;
  } catch {}
  return null;
}

/**
 * «Lo que cuenta el vendedor»: las tres filas siempre aparecen. «Sin detalle» no significa «sin defectos».
 * Mantenimiento cuenta cualquier dato: nivel de historial, registros o texto libre.
 */
export function buildChecklist(listing: PublicListing, rich: RichListingData): VisitChecklistItem[] {
  const flaws = rich.flaws.length;
  const withPhoto = rich.flaws.filter((flaw) => flaw.photo_id).length;
  const photoNote = !flaws ? "" : withPhoto === flaws ? ", con foto" : withPhoto ? `, ${withPhoto} con foto` : ", sin foto";
  const details: VisitChecklistItem = flaws || text(listing.known_issues)
    ? {
      id: "detalles", label: "Detalles a considerar", state: "included", status: "Incluido", href: "#lo-que-debes-saber",
      note: flaws ? `${plural(flaws, "detalle declarado", "detalles declarados")}${photoNote}` : "Descritos por el vendedor",
    }
    : { id: "detalles", label: "Detalles a considerar", state: "missing", status: "Sin detalle" };

  const records = rich.serviceRecords.length;
  const level = rich.documentation?.service_history_level;
  const proof = rich.serviceRecords.some((record) => record.document_available);
  const levelText = level === "complete" ? "Historial completo" : level === "partial" ? "Historial parcial" : level === "none" ? "Sin historial de servicio" : null;
  const maintenanceText = text(listing.maintenance_history);
  const maintenance: VisitChecklistItem = levelText || records || maintenanceText
    ? {
      id: "mantenimiento", label: "Mantenimiento", state: "included", status: "Incluido",
      href: records || maintenanceText ? "#bitacora" : "#papeles",
      note: [levelText, records ? plural(records, "registro", "registros") : null, proof ? "con comprobante" : null].filter(Boolean).join(", ")
        || "Descrito por el vendedor",
    }
    : { id: "mantenimiento", label: "Mantenimiento", state: "missing", status: "Sin detalle" };

  const documentType = known(DOCUMENT_TYPE_LABELS, rich.documentation?.document_type);
  const documents: VisitChecklistItem = documentType
    ? { id: "documentos", label: "Documentos", state: "included", status: "Declarados", note: documentType, href: "#papeles" }
    : { id: "documentos", label: "Documentos", state: "missing", status: "Sin información" };

  return [maintenance, details, documents];
}

/** Solo eventos con fecha. La llegada con el dueño actual no tiene kilometraje declarado. */
export function buildTimelineEvents(rich: RichListingData): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  const ownership = rich.ownership;
  if (ownership?.ownedSinceYear) {
    const month = ownership.ownedSinceMonth ? `${MONTHS[ownership.ownedSinceMonth - 1]} de ` : "";
    events.push({ id: "propietario", year: ownership.ownedSinceYear, mileageKm: null, text: `Con el propietario actual desde ${month}${ownership.ownedSinceYear}` });
  }
  for (const record of rich.serviceRecords) {
    if (!record.service_date) continue;
    const date = new Date(record.service_date);
    if (Number.isNaN(date.getTime())) continue;
    events.push({
      id: record.id, year: date.getUTCFullYear(), mileageKm: record.mileage_km, text: record.description,
      note: record.document_available ? "El propietario declara tener comprobante" : undefined,
    });
  }
  return events;
}

/** Mecánica, identidad y ubicación del auto. */
export function buildSpecs(listing: PublicListing, rich: RichListingData) {
  const owners = rich.ownership?.knownOwnerCount;
  return [
    { label: "Kilometraje", value: listing.mileage_km === null ? null : formatKm(listing.mileage_km) },
    { label: "Motor", value: text(listing.engine) },
    { label: "Transmisión", value: text(listing.transmission) },
    { label: "Tracción", value: text(listing.drivetrain) },
    { label: "Combustible", value: text(listing.fuel_type) },
    { label: "Carrocería", value: text(listing.body_style) },
    { label: "Exterior", value: text(listing.exterior_color) },
    { label: "Interior", value: text(listing.interior_color) },
    { label: "Dueños conocidos", value: owners && owners !== "unknown" ? owners : null },
    { label: "Originalidad", value: known(ORIGINALITY_LABELS, rich.ownership?.originalityStatus) },
    { label: "VIN/NIV", value: rich.ownership?.vinMasked ?? null },
    { label: "Ubicación", value: [listing.city, listing.state_region].map(text).filter(Boolean).join(", ") || null },
  ];
}

/** Papeles del auto. Se muestran aparte para no mezclarlos con la mecánica. */
export function buildPapers(rich: RichListingData) {
  const doc = rich.documentation ?? {};
  const keys = Number(doc.keys_count);
  return [
    { label: "Documento", value: known(DOCUMENT_TYPE_LABELS, doc.document_type) },
    { label: "Historial de servicio", value: known(SERVICE_HISTORY_LABELS, doc.service_history_level) },
    { label: "Llaves", value: keys > 0 ? String(keys) : null },
    { label: "Manual del propietario", value: known(DECLARED_STATUS_LABELS, doc.owners_manual) },
    { label: "Tarjeta de circulación", value: known(DECLARED_STATUS_LABELS, doc.registration_card) },
    { label: "Seguro vigente", value: known(DECLARED_STATUS_LABELS, doc.insurance_current) },
    { label: "Tenencias al corriente", value: known(DECLARED_STATUS_LABELS, doc.taxes_current) },
    { label: "Verificación", value: known(DECLARED_STATUS_LABELS, doc.emissions_status) },
  ];
}

export function buildListingDetail(listing: PublicListing, rich: RichListingData) {
  const ownerTexts = (items: Array<[string, string | null]>): OwnerText[] =>
    items.flatMap(([label, body]) => (text(body) ? [{ label, body: text(body)! }] : []));
  const flawCount = rich.flaws.length;

  return {
    folio: listing.folio,
    eyebrow: [listing.city, listing.state_region].map(text).filter(Boolean).join(", ") || undefined,
    brand: text(listing.brand_name) ?? undefined,
    model: text(listing.model_name) ?? listing.title,
    variant: text(listing.variant) ?? undefined,
    accent: [listing.year, text(listing.exterior_color)].filter(Boolean).join(", ") || undefined,
    facts: [listing.mileage_km === null ? null : formatKm(listing.mileage_km), text(listing.transmission), text(listing.engine), text(listing.body_style)]
      .filter((fact): fact is string => Boolean(fact)),
    checklist: buildChecklist(listing, rich),
    story: text(listing.owner_description),
    storyExtras: ownerTexts([
      ["Historia de propiedad", listing.ownership_history],
      ["Notas sobre la propiedad", rich.ownership?.ownershipNotes ?? null],
      ["Por qué lo vende", listing.sale_reason],
    ]),
    timeline: buildTimelineEvents(rich),
    undatedServices: rich.serviceRecords.filter((record) => !record.service_date),
    maintenanceWords: ownerTexts([["Mantenimiento", listing.maintenance_history]]),
    flaws: rich.flaws.map((flaw, index) => ({
      ...flaw,
      kicker: `${FLAW_CATEGORY_LABELS[flaw.category] ?? flaw.category} · ${index + 1} de ${flawCount}`,
    })),
    modifications: rich.modifications.map((item) => ({ ...item, categoryLabel: MODIFICATION_CATEGORY_LABELS[item.category] ?? item.category })),
    knowWords: ownerTexts([["Problemas conocidos", listing.known_issues], ["Modificaciones", listing.modifications]]),
    specs: buildSpecs(listing, rich),
    papers: buildPapers(rich),
    equipment: rich.equipment,
    includedItems: rich.includedItems,
    videos: rich.videos.flatMap((video) => {
      const embed = video.external_url ? videoEmbed(video.external_url) : null;
      return embed ? [{ id: video.id, embed, title: `Video: ${VIDEO_TYPE_LABELS[video.type] ?? video.type}`, uploaded: false }] : [];
    }),
    seller: {
      username: listing.owner_username,
      line: [rich.ownership?.ownedSinceYear ? `Dueño desde ${rich.ownership.ownedSinceYear}` : null, text(listing.city)].filter(Boolean).join(" · ") || undefined,
    },
  };
}

export type ListingDetail = ReturnType<typeof buildListingDetail>;

/** Vertical si la portada es más alta que ancha. Sin fotos, 4:3. */
export function coverOrientation(photo: { width: number; height: number } | undefined) {
  return photo && photo.height > photo.width ? "portrait" : "landscape";
}
