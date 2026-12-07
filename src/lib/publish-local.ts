import type { ExtrasBr31 } from "@/lib/captura/contrato-br31";
import type { AttestationKey, MileageUnit, PublishDraft } from "@/lib/br28-draft";

/**
 * Lo que BR-28 deja en el navegador: la unidad en que se escribió el kilometraje (hasta BR-26), las declaraciones
 * marcadas antes de enviar (se registran con su versión al enviar) y lo de la captura guiada que BR-30 todavía no guarda.
 */
export type PublishLocalExtras = {
  mileage?: { unit: MileageUnit; value: number | null };
  services?: Array<{ id: string; unit: MileageUnit; mileage: number | null }>;
  attestations?: Partial<Record<AttestationKey, boolean>>;
  /** Id de la foto → toma, solo mientras la foto recién subida llega del servidor; la toma vive en `listing_media.shot`. */
  tomas?: Record<string, string>;
  /** Id de la foto → avisos de la revisión local de calidad. */
  calidad?: Record<string, string[]>;
  /** Portada elegida a mano; sin ella, la portada por omisión es Frente ¾. */
  portadaElegida?: string;
  /** Contadores para `capture_meta`. */
  captura?: { tomasPorCamara: number; tomasAMano: number };
  /** Campos llenados por «Leer», con su valor y fragmento, mientras el vendedor no los edite. */
  detectados?: Record<string, { valor: string; fragmento: string | null }>;
  /** Campos que el vendedor corrigió después de «Leer» (para `capture_meta`). */
  corregidos?: string[];
  /** Valores detectados originalmente (para `capture_meta.campos_detectados`). */
  leidos?: Record<string, string>;
  /** TODO(BR-31): asientos, cobertura y tomas recomendadas sin columna todavía. */
  br31?: ExtrasBr31;
  /** Última tarjeta de publicar-v2, para volver ahí. */
  tarjeta?: string;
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
  // La unidad solo se respeta si el valor guardado en km sigue correspondiendo a lo que se escribió.
  const sameKm = (miles: number | null, km: number | null) => miles !== null && km !== null && Math.abs(Math.round(miles * 1.609344) - km) <= 1;
  if (extras.mileage?.unit === "mi" && sameKm(extras.mileage.value, draft.mileage)) {
    next.mileage = extras.mileage.value;
    next.mileageUnit = "mi";
  }
  if (extras.services) {
    const byId = new Map(extras.services.map((service) => [service.id, service]));
    next.services = draft.services.map((service) => {
      const extra = byId.get(service.id);
      return extra?.unit === "mi" && sameKm(extra.mileage, service.mileage) ? { ...service, unit: "mi" as const, mileage: extra.mileage } : service;
    });
  }
  if (extras.attestations) next.attestations = { ...draft.attestations, ...extras.attestations };
  return next;
}

export function extrasFromDraft(draft: PublishDraft): PublishLocalExtras {
  return {
    mileage: { unit: draft.mileageUnit, value: draft.mileage },
    services: draft.services.map((service) => ({ id: service.id, unit: service.unit, mileage: service.mileage })),
    attestations: draft.attestations,
  };
}
