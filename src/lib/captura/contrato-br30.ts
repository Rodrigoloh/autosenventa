/**
 * Contrato de BR-30 (rama backend/br-30, `9ef120f`) tal como lo usa la captura guiada.
 * Mismos nombres que el backend: `shot` (enum listing_photo_shot), `set_listing_photo_layout` y `capture_meta`.
 *
 * TODO(BR-30): mientras backend/br-30 no esté integrada en esta rama:
 *  - `finalizePhotoUploadAction(reservationId, shot)` todavía no recibe la toma: la toma vive en el navegador.
 *  - `setListingPhotoLayoutAction` guarda orden y portada con las RPC actuales; la toma no llega al servidor.
 *  - `capture_meta` se envía en el guardado automático, pero el esquema actual lo descarta.
 * Al integrar: pasar `shot` a finalize, llamar `set_listing_photo_layout` y leer `shot` de `getPrivateListingPhotos`.
 */
import type { Toma } from "./tomas";

/** Valor de `listing_media.shot`. */
export type ListingPhotoShot = Toma;

/** Una entrada de `set_listing_photo_layout(target_listing_id, photos, cover_id)`, en el orden final. */
export type PhotoLayoutEntry = { id: string; shot: ListingPhotoShot | null };
export type PhotoLayoutInput = { listingId: string; photos: PhotoLayoutEntry[]; coverId: string };

/** `listings.capture_meta`. El servidor exige exactamente estas cinco claves y un máximo de 8 KB. */
export type CaptureMeta = {
  lector_version: string;
  campos_detectados: Record<string, string | number | boolean>;
  campos_corregidos: string[];
  tomas_por_camara: number;
  tomas_etiquetadas_a_mano: number;
};

export const CAPTURE_META_MAX_BYTES = 8192;

/** Serializa para el campo de formulario `capture_meta`; recorta lo detectado si pasa de 8 KB. */
export function captureMetaField(meta: CaptureMeta): string {
  let value = JSON.stringify(meta);
  if (new TextEncoder().encode(value).length <= CAPTURE_META_MAX_BYTES) return value;
  const recortado = Object.fromEntries(Object.entries(meta.campos_detectados).map(([key, v]) => [key, typeof v === "string" ? v.slice(0, 80) : v]));
  value = JSON.stringify({ ...meta, campos_detectados: recortado });
  return new TextEncoder().encode(value).length <= CAPTURE_META_MAX_BYTES ? value : JSON.stringify({ ...meta, campos_detectados: {} });
}
