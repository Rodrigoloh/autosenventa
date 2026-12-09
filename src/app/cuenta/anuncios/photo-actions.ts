"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { cleanupListingPhotoUpload } from "@/lib/listing-photo-upload-cleanup.server";
import type { PhotoLayoutInput } from "@/lib/captura/contrato-br30";
import { TOMAS, type Toma } from "@/lib/captura/tomas";
import { MAX_LISTING_PHOTOS, photoReorderRequestSchema, photoUploadRequestSchema } from "@/lib/listing-photo-validation";
import { buildListingPhotoVariants, type ListingVariantManifest } from "@/lib/listing-photo-variants";
import { validateUploadedPhoto } from "@/lib/listing-photo-validation.server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const reservationIdSchema = z.uuid();
const mediaIdSchema = z.uuid();

export type ReservePhotoResult =
  | { ok: true; reservationId: string; storagePath: string; token: string }
  | { ok: false; message: string; reservationId?: string; cleanupCompleted?: boolean };

export type FinalizePhotoResult =
  | { ok: true; mediaId: string }
  | { ok: false; message: string };

export type ManagePhotoResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

function revalidateListingPhotos(listingId: string) {
  revalidatePath(`/cuenta/anuncios/${listingId}/editar`);
  revalidatePath(`/cuenta/anuncios/${listingId}/vista-previa`);
}

export async function reservePhotoUploadAction(input: unknown): Promise<ReservePhotoResult> {
  const viewer = await requireUser();
  const parsed = photoUploadRequestSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Los datos del archivo no son válidos." };
  }

  const supabase = await createClient();
  const { data: listing } = await supabase.from("listings")
    .select("id,status")
    .eq("id", parsed.data.listingId)
    .eq("owner_id", viewer.id)
    .maybeSingle();
  if (!listing || !["draft", "changes_requested"].includes(listing.status)) {
    return { ok: false, message: "Sólo puedes subir fotografías a un anuncio propio editable." };
  }

  const { data, error } = await supabase.rpc("reserve_listing_photo_upload", {
    target_listing_id: parsed.data.listingId,
    target_mime_type: parsed.data.mimeType,
    target_size_bytes: parsed.data.sizeBytes,
    target_extension: parsed.data.extension,
  }).single();
  if (error || !data) {
    return { ok: false, message: error?.message.includes("limit")
      ? "El anuncio ya alcanzó el máximo de 20 fotografías o reservas activas."
      : "No pudimos reservar un espacio para esta fotografía." };
  }

  const reservation = data as { reservation_id: string; storage_path: string };
  const signed = await supabase.storage.from("listing-media")
    .createSignedUploadUrl(reservation.storage_path, { upsert: false });
  if (signed.error || !signed.data?.token) {
    const cleanup = await cleanupListingPhotoUpload(reservation.reservation_id, viewer.id);
    return {
      ok: false,
      message: cleanup.ok
        ? "No pudimos preparar la subida privada. Subida cancelada."
        : "No pudimos preparar la subida privada.",
      reservationId: cleanup.ok ? undefined : reservation.reservation_id,
      cleanupCompleted: cleanup.ok,
    };
  }

  return {
    ok: true,
    reservationId: reservation.reservation_id,
    storagePath: reservation.storage_path,
    token: signed.data.token,
  };
}

export async function cancelPhotoUploadAction(reservationId: string): Promise<ManagePhotoResult> {
  const viewer = await requireUser();
  if (!reservationIdSchema.safeParse(reservationId).success) {
    return { ok: false, message: "La reserva de subida no es válida." };
  }
  const result = await cleanupListingPhotoUpload(reservationId, viewer.id);
  if (result.listingId) revalidateListingPhotos(result.listingId);
  return result.ok
    ? { ok: true, message: result.message }
    : { ok: false, message: result.message };
}

async function cleanupRejectedUpload(
  admin: ReturnType<typeof createAdminClient>,
  reservation: { id: string; requested_by: string; storage_path: string },
) {
  const removed = await admin.storage.from("listing-media").remove([reservation.storage_path]);
  if (removed.error) return false;
  const deleted = await admin.from("listing_photo_uploads").delete()
    .eq("id", reservation.id)
    .eq("requested_by", reservation.requested_by);
  return !deleted.error;
}

export async function finalizePhotoUploadAction(reservationId: string, shot: string | null = null): Promise<FinalizePhotoResult> {
  const viewer = await requireUser();
  if (!reservationIdSchema.safeParse(reservationId).success) {
    return { ok: false, message: "La reserva de subida no es válida." };
  }

  const admin = createAdminClient();
  const { data: rawReservation, error: reservationError } = await admin
    .from("listing_photo_uploads")
    .select("id,listing_id,requested_by,storage_path,expected_mime_type,expected_size_bytes,expires_at")
    .eq("id", reservationId)
    .maybeSingle();
  const reservation = rawReservation as null | {
    id: string;
    listing_id: string;
    requested_by: string;
    storage_path: string;
    expected_mime_type: string;
    expected_size_bytes: number;
    expires_at: string;
  };
  if (reservationError || !reservation || reservation.requested_by !== viewer.id) {
    return { ok: false, message: "No encontramos una reserva propia disponible." };
  }

  const { data: listing } = await admin.from("listings")
    .select("id,owner_id,status")
    .eq("id", reservation.listing_id)
    .maybeSingle();
  if (!listing || listing.owner_id !== viewer.id || !["draft", "changes_requested"].includes(listing.status)) {
    await cleanupRejectedUpload(admin, reservation);
    return { ok: false, message: "El anuncio ya no admite fotografías." };
  }
  if (new Date(reservation.expires_at).getTime() <= Date.now()) {
    await cleanupRejectedUpload(admin, reservation);
    return { ok: false, message: "La reserva expiró; selecciona nuevamente el archivo." };
  }

  const downloaded = await admin.storage.from("listing-media").download(reservation.storage_path);
  if (downloaded.error || !downloaded.data) {
    await cleanupRejectedUpload(admin, reservation);
    return { ok: false, message: "No encontramos el archivo privado que debía validarse." };
  }

  let validated;
  let variants;
  try {
    if (downloaded.data.size !== reservation.expected_size_bytes) {
      throw new Error("El tamaño subido no coincide con la reserva.");
    }
    const bytes = new Uint8Array(await downloaded.data.arrayBuffer());
    validated = await validateUploadedPhoto(bytes, reservation.expected_mime_type);
    variants = await buildListingPhotoVariants(bytes);
  } catch (error) {
    const cleaned = await cleanupRejectedUpload(admin, reservation);
    return {
      ok: false,
      message: cleaned
        ? (error instanceof Error ? error.message : "La fotografía no superó la validación.")
        : "La fotografía fue rechazada, pero no pudimos completar su limpieza. Inténtalo de nuevo.",
    };
  }

  const bucket = admin.storage.from("listing-media");
  const manifest = {} as ListingVariantManifest;
  const uploadedPaths: string[] = [];
  for (const variant of variants) {
    const path = `${reservation.listing_id}/${crypto.randomUUID()}.webp`;
    const uploaded = await bucket.upload(path, variant.data, { contentType: "image/webp", cacheControl: "3600", upsert: false });
    if (uploaded.error) {
      await bucket.remove([...uploadedPaths, path]);
      return { ok: false, message: "No pudimos guardar las variantes. Int?ntalo de nuevo." };
    }
    uploadedPaths.push(path);
    manifest[variant.kind] = { path, width: variant.width, height: variant.height, bytes: variant.data.length };
  }
  const finalized = await admin.rpc("finalize_listing_photo_with_shot", {
    target_reservation_id: reservation.id,
    target_requester_id: viewer.id,
    verified_mime_type: validated.mimeType,
    verified_size_bytes: validated.sizeBytes,
    verified_width: validated.width,
    verified_height: validated.height,
    target_shot: shot,
    manifest,
  });

  let mediaId = typeof finalized.data === "string" ? finalized.data : null;
  if (finalized.error || !mediaId) {
    const { data: existing, error: lookupError } = await admin.from("listing_media")
      .select("id").eq("storage_path", manifest.gallery.path).eq("uploaded_by", viewer.id).maybeSingle();
    mediaId = existing?.id ?? null;
    if (!mediaId) {
      if (!lookupError && finalized.error?.code === "P0001") await bucket.remove(uploadedPaths);
      return { ok: false, message: "No pudimos finalizar la fotograf?a de forma segura." };
    }
  }

  if (!(await bucket.remove([reservation.storage_path])).error) {
    await admin.from("listing_photo_source_cleanup").delete().eq("storage_path", reservation.storage_path);
  }
  revalidateListingPhotos(reservation.listing_id);
  return { ok: true, mediaId };
}

export async function setListingPhotoCoverAction(mediaId: string): Promise<ManagePhotoResult> {
  await requireUser();
  if (!mediaIdSchema.safeParse(mediaId).success) {
    return { ok: false, message: "La fotografía no es válida." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_listing_photo_cover", { target_media_id: mediaId });
  if (error || data !== true) {
    return { ok: false, message: "No pudimos elegir la portada. Verifica que el anuncio siga siendo un borrador propio." };
  }
  const { data: media } = await supabase.from("listing_media").select("listing_id").eq("id", mediaId).maybeSingle();
  if (media) revalidateListingPhotos(media.listing_id);
  return { ok: true, message: "Portada actualizada." };
}

export async function reorderListingPhotosAction(input: unknown): Promise<ManagePhotoResult> {
  await requireUser();
  const parsed = photoReorderRequestSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "El orden no es válido." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("reorder_listing_photos", {
    target_listing_id: parsed.data.listingId,
    target_media_ids: parsed.data.mediaIds,
  });
  if (error || data !== true) {
    return { ok: false, message: "No pudimos guardar el orden completo. Recarga e inténtalo de nuevo." };
  }
  revalidateListingPhotos(parsed.data.listingId);
  return { ok: true, message: "Orden de fotografías guardado." };
}

const photoLayoutSchema = z.object({
  listingId: z.uuid(),
  photos: z.array(z.object({ id: z.uuid(), shot: z.enum(TOMAS.map(([toma]) => toma) as [Toma, ...Toma[]]).nullable() })).min(1).max(MAX_LISTING_PHOTOS),
  coverId: z.uuid(),
}).refine((value) => value.photos.some((photo) => photo.id === value.coverId), { message: "La portada no es válida." })
  .refine((value) => new Set(value.photos.map((photo) => photo.id)).size === value.photos.length, { message: "El orden repite una foto." });

/**
 * Orden, portada y tomas de toda la galería en una sola llamada (BR-30 `set_listing_photo_layout`).
 * Lleva todos los ids del anuncio en orden; `shot: null` quita la toma.
 */
export async function setListingPhotoLayoutAction(input: PhotoLayoutInput): Promise<ManagePhotoResult> {
  await requireUser();
  const parsed = photoLayoutSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Las fotos no son válidas." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_listing_photo_layout", {
    target_listing_id: parsed.data.listingId,
    photos: parsed.data.photos,
    cover_id: parsed.data.coverId,
  });
  if (error) return { ok: false, message: "No pudimos guardar las fotos. Recarga e inténtalo de nuevo." };
  revalidateListingPhotos(parsed.data.listingId);
  return { ok: true, message: "Fotos guardadas." };
}

export async function deleteListingPhotoAction(mediaId: string): Promise<ManagePhotoResult> {
  const viewer = await requireUser();
  if (!mediaIdSchema.safeParse(mediaId).success) {
    return { ok: false, message: "La fotografía no es válida." };
  }

  const supabase = await createClient();
  const prepared = await supabase.rpc("prepare_listing_photo_deletion", {
    target_media_id: mediaId,
  }).single();
  if (prepared.error || !prepared.data) {
    return { ok: false, message: "No pudimos preparar la eliminación. Sólo se permiten fotografías de un borrador propio." };
  }
  const deletion = prepared.data as { deleting_listing_id: string; deleting_storage_path: string };
  const admin = createAdminClient();
  const { data: media, error: mediaError } = await admin.from("listing_media")
    .select("variants").eq("id", mediaId).single();
  if (mediaError) return { ok: false, message: "No pudimos consultar las variantes; reintenta la eliminaci?n." };
  const variants = media.variants as ListingVariantManifest | null;
  const paths = new Set([deletion.deleting_storage_path, ...Object.values(variants ?? {}).map(asset => asset.path)]);
  const removed = await admin.storage.from("listing-media").remove([...paths]);
  if (removed.error) {
    // Sólo se revierte el marcador si Postgres confirma que el objeto todavía existe.
    await admin.rpc("cancel_listing_photo_deletion", {
      target_media_id: mediaId,
      target_requester_id: viewer.id,
    });
    return { ok: false, message: "Storage no confirmó la eliminación. La fotografía se conservó; inténtalo de nuevo." };
  }

  const finalized = await admin.rpc("finalize_listing_photo_deletion", {
    target_media_id: mediaId,
    target_requester_id: viewer.id,
  }).single();
  if (finalized.error || !finalized.data) {
    const { data: existing } = await admin.from("listing_media").select("id").eq("id", mediaId).maybeSingle();
    if (existing) {
      return {
        ok: false,
        message: "El archivo ya fue eliminado, pero falta cerrar el cambio en la base. Usa Eliminar otra vez para reintentarlo.",
      };
    }
  }

  revalidateListingPhotos(deletion.deleting_listing_id);
  return { ok: true, message: "Fotografía eliminada y orden actualizado." };
}
