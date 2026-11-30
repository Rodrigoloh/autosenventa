import sharp from "sharp";
import { detectImageMime, MAX_PHOTO_PIXELS } from "./listing-photo-validation";
import type { SpotResult } from "./spots-types";

export const MAX_SPOT_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_SPOT_IMAGE_EDGE = 6000;

export async function normalizeSpotImage(bytes: Uint8Array): Promise<SpotResult<{
  bytes: Buffer; width: number; height: number;
}>> {
  if (bytes.byteLength === 0) return { ok: false, error: "SPOT_MEDIA_FILE_REQUIRED" };
  if (bytes.byteLength > MAX_SPOT_UPLOAD_BYTES) return { ok: false, error: "SPOT_MEDIA_TOO_LARGE" };
  const mime = detectImageMime(bytes);
  if (!mime) return { ok: false, error: "SPOT_MEDIA_UNSUPPORTED_TYPE" };

  // Reading the header does not decode pixels. Constrain the dimensions before decoding.
  try {
    const metadata = await sharp(bytes, { limitInputPixels: false, failOn: "warning" }).metadata();
    if (`image/${metadata.format}` !== mime || (metadata.pages ?? 1) !== 1) {
      return { ok: false, error: "SPOT_MEDIA_UNSUPPORTED_TYPE" };
    }
    const { width, height } = metadata;
    if (!width || !height || Math.max(width, height) > MAX_SPOT_IMAGE_EDGE || width * height > MAX_PHOTO_PIXELS) {
      return { ok: false, error: "SPOT_MEDIA_DIMENSIONS" };
    }
    // Sharp strips metadata by default. Apply EXIF orientation before discarding it.
    const { data, info } = await sharp(bytes, { limitInputPixels: MAX_PHOTO_PIXELS, failOn: "warning" })
      .autoOrient()
      .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
      .toColourspace("srgb")
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    if (data.byteLength > MAX_SPOT_UPLOAD_BYTES) return { ok: false, error: "SPOT_MEDIA_TOO_LARGE" };
    return { ok: true, data: { bytes: data, width: info.width, height: info.height } };
  } catch {
    return { ok: false, error: "SPOT_MEDIA_INVALID_IMAGE" };
  }
}
