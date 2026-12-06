import type { AttestationKey, MileageUnit, PublishDraft, StepId } from "@/lib/listing-completeness";

/**
 * Datos del asistente que todavía no tienen columna (BR-28): paso donde se quedó, marca o modelo escritos a mano,
 * origen, emplacado, unidad de los kilometrajes, nombre del comprobante, declaraciones aceptadas y guía de tomas.
 * Se guardan en este navegador. Cuando BR-28 los agregue, este módulo se reemplaza por el adaptador real.
 */
export type PublishLocalExtras = {
  step?: StepId;
  customBrand?: string;
  customModel?: string;
  origin?: string;
  plates?: string;
  mileage?: { unit: MileageUnit; value: number | null };
  services?: Array<{ unit: MileageUnit; mileage: number | null; proofName: string | null }>;
  attestations?: Partial<Record<AttestationKey, boolean>>;
  /** Toma de la guía → id de la foto que la cubre. */
  shots?: Record<string, string>;
};

const key = (listingId: string) => `drvn:publicar:${listingId}`;

export function readPublishExtras(listingId: string): PublishLocalExtras {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(window.localStorage.getItem(key(listingId)) ?? "{}") as PublishLocalExtras; }
  catch { return {}; }
}

export function writePublishExtras(listingId: string, patch: PublishLocalExtras) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(key(listingId), JSON.stringify({ ...readPublishExtras(listingId), ...patch })); }
  catch { /* Modo privado o sin espacio: el asistente sigue funcionando sin recordar estos datos. */ }
}

export function forgetPublishExtras(listingId: string) {
  if (typeof window !== "undefined") window.localStorage.removeItem(key(listingId));
}

/** Aplica al borrador del servidor lo que solo vive en el navegador. */
export function mergeExtras(draft: PublishDraft, extras: PublishLocalExtras): PublishDraft {
  const next = { ...draft };
  if (extras.customBrand && draft.brandId === null) next.customBrand = extras.customBrand;
  if (extras.customModel && draft.modelId === null) next.customModel = extras.customModel;
  if (extras.origin) next.origin = extras.origin;
  if (extras.plates) next.plates = extras.plates;
  // La unidad solo se respeta si el valor guardado en km sigue correspondiendo a lo que se escribió.
  if (extras.mileage?.unit === "mi" && extras.mileage.value !== null && draft.mileage !== null
    && Math.abs(Math.round(extras.mileage.value * 1.609344) - draft.mileage) <= 1) {
    next.mileage = extras.mileage.value;
    next.mileageUnit = "mi";
  }
  if (extras.services) {
    next.services = draft.services.map((service, index) => {
      const extra = extras.services?.[index];
      if (!extra) return service;
      const sameMileage = extra.unit === "mi" && extra.mileage !== null && service.mileage !== null && Math.abs(Math.round(extra.mileage * 1.609344) - service.mileage) <= 1;
      return { ...service, proofName: extra.proofName, ...(sameMileage ? { unit: "mi" as const, mileage: extra.mileage } : {}) };
    });
  }
  if (extras.attestations) next.attestations = { ...draft.attestations, ...extras.attestations };
  return next;
}

export function extrasFromDraft(draft: PublishDraft): PublishLocalExtras {
  return {
    customBrand: draft.customBrand,
    customModel: draft.customModel,
    origin: draft.origin,
    plates: draft.plates,
    mileage: { unit: draft.mileageUnit, value: draft.mileage },
    services: draft.services.map((service) => ({ unit: service.unit, mileage: service.mileage, proofName: service.proofName })),
    attestations: draft.attestations,
  };
}
