"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import type { PublishDraft } from "@/lib/br28-draft";
import { EDITABLE_LISTING_STATUSES, listingDraftSchema } from "@/lib/listing-validation";
import { EQUIPO_MAX, EQUIPO_MAX_LARGO } from "@/lib/captura/contrato-br31";
import { listingFormValues, richPayload } from "@/lib/publish-draft-mapping";
import { createClient } from "@/lib/supabase/server";

export type AutosaveResult =
  | { ok: true; savedAt: string }
  | { ok: false; code: "invalid" | "not_editable" | "unknown"; message: string; fieldErrors?: Record<string, string> };

/** Claves de `listings` → campo del asistente, para marcar el error en el lugar correcto. */
const FIELD_FOR_COLUMN: Record<string, string> = {
  brand_id: "brand", model_id: "model", brand_text: "brand", model_text: "model", category_id: "category", year: "year", mileage_km: "mileage", price_mxn: "price",
  city: "location", state_region: "location", municipality_id: "location", transmission: "transmission", transmission_speeds: "transmissionSpeeds", owner_description: "story",
};

const card = z.object({ id: z.string().max(64), category: z.string().max(20), description: z.string().max(2000), photoId: z.string().max(64).nullable(), photoIds: z.array(z.string().max(64)).max(4).optional() });
// Límite de forma, no de reglas: las reglas de negocio están en listingDraftSchema y en el RPC.
const draftSchema = z.object({
  brandId: z.number().int().nullable(), modelId: z.number().int().nullable(), categoryId: z.number().int().nullable(),
  customBrand: z.string().max(80), customModel: z.string().max(80),
  variant: z.string(), year: z.number().nullable(), mileage: z.number().nullable(), mileageUnit: z.enum(["km", "mi"]),
  priceMxn: z.number().nullable(), municipalityId: z.string().regex(/^(\d{5})?$/).catch(""), city: z.string(), stateRegion: z.string(),
  transmission: z.string(), transmissionSpeeds: z.number().int().min(3).max(10).nullable().catch(null), bodyStyle: z.string(), drivetrain: z.string(), fuelType: z.string(), engine: z.string(),
  exteriorColor: z.string(), interiorColor: z.string(), seatMaterial: z.string().max(20), insuranceCoverage: z.string().max(20),
  story: z.string(), ownedSince: z.string().max(7), knownOwners: z.string().max(10), ownershipHistory: z.string(), saleReason: z.string(), usage: z.string().max(2000),
  services: z.array(z.object({ id: z.string().max(64), date: z.string().max(10), mileage: z.number().nullable(), unit: z.enum(["km", "mi"]), description: z.string().max(200), hasProof: z.boolean(), proofName: z.string().max(200).nullable() })).max(60),
  maintenanceNotes: z.string(), serviceHistoryLevel: z.string().max(20),
  hasIssues: z.boolean().nullable(), flaws: z.array(card).max(30), hasMods: z.boolean().nullable(), mods: z.array(card).max(30),
  originality: z.string().max(30), equipment: z.array(z.string().trim().min(1).max(EQUIPO_MAX_LARGO)).max(EQUIPO_MAX),
  videos: z.array(z.object({ id: z.string().max(64), type: z.string().max(30), url: z.string().max(500) })).max(3),
  documentType: z.string().max(40), origin: z.string().max(40), plates: z.string().max(60), taxes: z.string().max(20), keys: z.string().max(3), vin: z.string().max(30),
  // Verificación, tarjeta de circulación y seguro: sin declararlos zod los descartaba y se guardaban como «unknown».
  verification: z.string().max(10), circulationCard: z.string().max(10), insurance: z.string().max(10),
  attestations: z.record(z.string(), z.boolean()),
});

/**
 * Guardado automático del asistente: datos básicos (con `last_step`, `brand_text`, `model_text`) y luego la ficha
 * con `save_listing_rich`. No redirige: el asistente muestra «Guardado hace N s» o el error.
 */
/** `captureMeta`: JSON para `listing_capture_meta.capture_meta` (BR-30); el esquema lo valida (máximo 8 KB). Sin él se conserva el anterior. */
export async function autosavePublishDraftAction(listingId: string, input: PublishDraft, lastStep: number, captureMeta?: string): Promise<AutosaveResult> {
  const viewer = await requireUser();
  if (!z.uuid().safeParse(listingId).success) return { ok: false, code: "invalid", message: "El anuncio no es válido." };
  const shape = draftSchema.safeParse(input);
  if (!shape.success) return { ok: false, code: "invalid", message: "No pudimos leer el borrador. Recarga la página." };
  const draft = shape.data as PublishDraft;

  const step = Number.isInteger(lastStep) && lastStep >= 1 && lastStep <= 7 ? lastStep : undefined;
  const meta = typeof captureMeta === "string" && captureMeta.length <= 8192 ? { capture_meta: captureMeta } : {};
  const parsed = listingDraftSchema.safeParse({ ...listingFormValues(draft), last_step: step === undefined ? "" : String(step), ...meta });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const column = String(issue.path[0]);
      fieldErrors[FIELD_FOR_COLUMN[column] ?? column] ??= issue.message;
    }
    return { ok: false, code: "invalid", message: "Revisa los campos marcados.", fieldErrors };
  }

  const supabase = await createClient();
  const { data: current } = await supabase.from("listings").select("id,status").eq("id", listingId).eq("owner_id", viewer.id).maybeSingle();
  if (!current) return { ok: false, code: "not_editable", message: "No encontramos este anuncio." };
  if (!EDITABLE_LISTING_STATUSES.includes(current.status as (typeof EDITABLE_LISTING_STATUSES)[number])) {
    return { ok: false, code: "not_editable", message: "Este anuncio ya no se puede editar." };
  }

  // Sin respuesta Sí/No no se toca el texto legado: BR-28 no lo interpreta y no debe perderse.
  // La cobertura va en save_listing_rich, en la misma transacción que la documentación (BR-31).
  // capture_meta vive en listing_capture_meta (BR-30), no en listings.
  const { known_issues: knownIssues, modifications, insurance_coverage: coverage, capture_meta: captureMetaValue, ...rest } = parsed.data;
  // Ubicación (BR-23): con municipio elegido se guarda municipality_id y el trigger escribe city/state_region con los
  // nombres oficiales; sin municipio no se toca nada (un texto viejo no debe borrar ni recalcular el municipio).
  const { city, state_region: stateRegion, ...withoutPlace } = rest;
  void city; void stateRegion;
  const place = draft.municipalityId ? { municipality_id: draft.municipalityId } : {};
  const values = { ...withoutPlace, ...place, ...(draft.hasIssues === null ? {} : { known_issues: knownIssues }), ...(draft.hasMods === null ? {} : { modifications }) };
  // Marca y modelo escritos a mano van en brand_text / model_text; los ids de catálogo deben estar relacionados.
  if (values.brand_id !== null) {
    const { data } = await supabase.from("brands").select("id").eq("id", values.brand_id).eq("active", true).maybeSingle();
    if (!data) return { ok: false, code: "invalid", message: "Esa marca ya no está disponible.", fieldErrors: { brand: "Elige otra marca." } };
  }
  if (values.model_id !== null) {
    const { data } = await supabase.from("models").select("id").eq("id", values.model_id).eq("brand_id", values.brand_id ?? -1).eq("active", true).maybeSingle();
    if (!data) return { ok: false, code: "invalid", message: "Ese modelo no corresponde a la marca.", fieldErrors: { model: "Elige otro modelo." } };
  }
  if (values.category_id !== null) {
    const { data } = await supabase.from("categories").select("id").eq("id", values.category_id).eq("active", true).maybeSingle();
    if (!data) values.category_id = null;
  }

  const { data: updated, error } = await supabase.from("listings").update(values)
    .eq("id", listingId).eq("owner_id", viewer.id).in("status", [...EDITABLE_LISTING_STATUSES]).select("id");
  if (error || updated?.length !== 1) return { ok: false, code: "unknown", message: "No pudimos guardar. Revisa tu conexión." };

  const [documentation, included, media] = await Promise.all([
    supabase.from("listing_documentation").select("*").eq("listing_id", listingId).maybeSingle(),
    supabase.from("listing_included_items").select("name,description").eq("listing_id", listingId).order("sort_order"),
    supabase.from("listing_media").select("id").eq("listing_id", listingId),
  ]);
  const payload = richPayload(listingId, draft, {
    documentation: documentation.data,
    includedItems: included.data ?? [],
    photoIds: new Set((media.data ?? []).map((row) => String(row.id))),
  });
  const rich = await supabase.rpc("save_listing_rich", { target_listing_id: listingId, payload: { ...payload, insurance_coverage: coverage ?? null } });
  if (rich.error) return { ok: false, code: "unknown", message: "Guardamos los datos del auto, pero no el resto de la ficha. Lo intentaremos de nuevo." };
  if (captureMetaValue !== undefined) {
    const { error: metaError } = await supabase.from("listing_capture_meta").upsert({ listing_id: listingId, capture_meta: captureMetaValue });
    if (metaError) return { ok: false, code: "unknown", message: "Guardamos tu anuncio, pero no los datos de captura. Lo intentaremos de nuevo." };
  }

  // Sin revalidar /editar: el asistente ya tiene el estado y recargarlo en cada guardado sería costoso.
  revalidatePath("/cuenta/anuncios");
  revalidatePath(`/cuenta/anuncios/${listingId}/vista-previa`);
  return { ok: true, savedAt: new Date().toISOString() };
}
