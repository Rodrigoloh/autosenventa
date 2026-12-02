// Contrato de BR-01 (contactSeller), confirmado por backend el 2026-12-02. Solo tipos y textos de presentación.

export type ContactSellerInput = { listingId: string; message: string; idempotencyKey: string };
export type ContactSellerError = "unauthenticated" | "unavailable" | "rate_limited" | "invalid" | "unknown";
export type ContactSellerResult =
  | { ok: true; status: "queued" }
  | { ok: false; error: ContactSellerError; message: string; fieldErrors?: { message?: string }; retryAfterSeconds?: number };

export const CONTACT_MESSAGE_MAX = 1500;
export const CONTACT_MESSAGES = {
  empty: "Escribe tu mensaje antes de enviarlo.",
  tooLong: "Tu mensaje debe tener como máximo 1,500 caracteres.",
} as const;

/** Misma validación que el servidor, para avisar antes de enviar. */
export function validateContactMessage(message: string): string | null {
  const text = message.trim();
  if (!text) return CONTACT_MESSAGES.empty;
  if (text.length > CONTACT_MESSAGE_MAX) return CONTACT_MESSAGES.tooLong;
  return null;
}

/** Al ingresar, vuelve al anuncio con el formulario abierto. */
export function contactLoginHref(listingId: string) {
  return `/login?next=${encodeURIComponent(`/autos/${listingId}?contacto=1#contacto`)}`;
}

/** «Inténtalo de nuevo en …» a partir de retryAfterSeconds. Sin dato, un texto general. */
export function retryAfterText(seconds: number | undefined) {
  if (!seconds || seconds <= 0) return "Espera unos minutos e inténtalo de nuevo.";
  if (seconds < 60) return `Inténtalo de nuevo en ${seconds} ${seconds === 1 ? "segundo" : "segundos"}.`;
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `Inténtalo de nuevo en ${minutes} ${minutes === 1 ? "minuto" : "minutos"}.`;
  const hours = Math.ceil(minutes / 60);
  return `Inténtalo de nuevo en ${hours} ${hours === 1 ? "hora" : "horas"}.`;
}
