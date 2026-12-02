import sharp from "sharp";
import { MAX_PHOTO_PIXELS } from "./listing-photo-validation";

export type ListingVariantKind = "gallery" | "detail" | "card" | "thumbnail";
export type ListingVariantAsset = { path: string; width: number; height: number; bytes: number };
export type ListingVariantManifest = Record<ListingVariantKind, ListingVariantAsset>;
export const PUBLIC_LISTING_PHOTO_TTL = 2 * 60 * 60;

const sizes = [
  { kind: "gallery", width: 2400, height: 2400, fit: "inside", quality: 84 },
  { kind: "detail", width: 1720, height: 1720, fit: "cover", quality: 82 },
  { kind: "card", width: 880, height: 660, fit: "cover", quality: 80 },
  { kind: "thumbnail", width: 560, height: 420, fit: "cover", quality: 75 },
] as const;

export async function buildListingPhotoVariants(bytes: Uint8Array, format: "webp" | "avif" = "webp") {
  const input = sharp(bytes, { limitInputPixels: MAX_PHOTO_PIXELS, failOn: "warning" });
  const metadata = await input.metadata();
  const { width, height } = metadata.autoOrient;
  if (!width || !height || (metadata.pages ?? 1) !== 1) throw new Error("Invalid photo dimensions or animation");

  const variants = [];
  for (const size of sizes) {
    // Fit the 4:3 frame inside the source first so a small image never enlarges.
    const isPortraitCover = size.kind === "detail" && height > width;
    const cropUnit = Math.floor(Math.min(width / 4, height / 3, size.width / 4));
    const crop = size.fit === "cover" && !isPortraitCover && cropUnit >= 1;
    const pipeline = input.clone().autoOrient().toColourspace("srgb").resize({
      width: crop ? cropUnit * 4 : size.width,
      height: crop ? cropUnit * 3 : size.height,
      fit: crop ? "cover" : "inside",
      withoutEnlargement: true,
    });
    const output = format === "avif" ? pipeline.avif({ quality: 55, effort: 4 }) : pipeline.webp({ quality: size.quality });
    const { data, info } = await output.toBuffer({ resolveWithObject: true });
    variants.push({ kind: size.kind, data, width: info.width, height: info.height });
  }
  return variants;
}
