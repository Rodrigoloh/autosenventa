import "server-only";

import { cache } from "react";
import { draftCompleteness } from "@/lib/listing-completeness";
import { draftFromRows, type RichRows } from "@/lib/publish-draft-mapping";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Simulado hasta BR-28 (`getListingCompleteness`). Calcula el puntaje de anuncios publicados con la misma función
 * del asistente, a partir de las tablas actuales. Un anuncio publicado ya aceptó las declaraciones.
 * Devuelve solo números. Por defecto lee únicamente anuncios publicados; `includeUnpublished` es para Mis anuncios,
 * donde los ids ya vienen filtrados por dueño.
 */
export const getCompletenessScores = cache(async (ids: readonly string[], options: { includeUnpublished?: boolean } = {}): Promise<Map<string, number>> => {
  const unique = [...new Set(ids)];
  const scores = new Map<string, number>();
  if (!unique.length) return scores;
  const admin = createAdminClient();
  const [listings, media, ownership, documentation, equipment, modifications, flaws, services, videos] = await Promise.all([
    admin.from("listings").select("id,status,brand_id,model_id,category_id,variant,year,mileage_km,price_mxn,city,state_region,transmission,body_style,drivetrain,fuel_type,engine,exterior_color,interior_color,owner_description,ownership_history,maintenance_history,modifications,known_issues,sale_reason")
      .in("id", unique).in("status", options.includeUnpublished ? ["draft", "changes_requested", "submitted", "in_review", "approved", "published", "paused"] : ["published"]).is("deletion_started_at", null),
    admin.from("listing_media").select("listing_id").in("listing_id", unique).is("deletion_started_at", null),
    admin.from("listing_ownership_details").select("listing_id,owned_since_month,owned_since_year,known_owner_count,originality_status").in("listing_id", unique),
    admin.from("listing_documentation").select("listing_id,document_type,taxes_current,registration_card,emissions_status,insurance_current,keys_count,service_history_level").in("listing_id", unique),
    admin.from("listing_equipment").select("listing_id,name").in("listing_id", unique),
    admin.from("listing_modifications").select("listing_id,category,name,description").in("listing_id", unique),
    admin.from("listing_flaws").select("listing_id,category,title,description").in("listing_id", unique),
    admin.from("listing_service_records").select("listing_id,service_date,mileage_km,description,document_available").in("listing_id", unique),
    admin.from("listing_videos").select("listing_id,type,external_url").in("listing_id", unique).eq("status", "ready"),
  ]);
  if (listings.error) return scores;
  const group = <T extends { listing_id: string }>(rows: T[] | null) => {
    const map = new Map<string, T[]>();
    for (const row of rows ?? []) map.set(row.listing_id, [...(map.get(row.listing_id) ?? []), row]);
    return map;
  };
  const photos = group(media.data);
  const own = group(ownership.data);
  const docs = group(documentation.data);
  const eq = group(equipment.data);
  const mods = group(modifications.data);
  const fl = group(flaws.data);
  const sv = group(services.data);
  const vd = group(videos.data);
  for (const listing of listings.data ?? []) {
    const id = String(listing.id);
    const rich: RichRows = {
      ownership: own.get(id)?.[0] ?? null,
      documentation: docs.get(id)?.[0] ?? null,
      equipment: eq.get(id) ?? [],
      modifications: mods.get(id) ?? [],
      flaws: fl.get(id) ?? [],
      services: sv.get(id) ?? [],
      videos: vd.get(id) ?? [],
    };
    const draft = draftFromRows({ ...listing, id }, rich);
    // Un anuncio enviado ya aceptó las declaraciones; un borrador las acepta en el paso 6.
    const accepted = !["draft", "changes_requested"].includes(String(listing.status));
    draft.attestations = { attest_owner_authorized: accepted, attest_information_truthful: accepted, attest_modifications_and_issues_disclosed: accepted, attest_legal_documentation: accepted };
    scores.set(id, draftCompleteness(draft, { photoCount: photos.get(id)?.length ?? 0 }).score);
  }
  return scores;
});
