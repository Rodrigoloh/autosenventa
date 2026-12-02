import { z } from "zod";

export const CONTACT_MESSAGE_MAX = 1500;
export type ContactSellerInput = { listingId: string; message: string; idempotencyKey: string };
export type ContactFieldErrors = Partial<Record<keyof ContactSellerInput, string[]>>;
export type ContactSellerResult =
  | { ok: true; status: "queued" }
  | { ok: false; error: "invalid"; message: string; fieldErrors?: ContactFieldErrors }
  | { ok: false; error: "rate_limited"; message: string; retryAfterSeconds: number }
  | { ok: false; error: "unauthenticated" | "unavailable" | "unknown"; message: string };

export const contactSellerInputSchema = z.object({
  listingId: z.uuid({ error: "No pudimos identificar el anuncio. Recarga la página." }),
  message: z.string({ error: "Escribe tu mensaje antes de enviarlo." }).trim()
    .min(1, "Escribe tu mensaje antes de enviarlo.")
    .max(CONTACT_MESSAGE_MAX, "Tu mensaje debe tener como máximo 1,500 caracteres."),
  idempotencyKey: z.uuid({ error: "No pudimos identificar este intento. Vuelve a abrir el formulario." }),
}).strict();
