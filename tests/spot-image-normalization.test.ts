import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { MAX_SPOT_UPLOAD_BYTES, normalizeSpotImage } from "../src/lib/spot-image-normalization";

test("spot image validation rejects empty, oversized, fake and corrupt files", async () => {
  assert.deepEqual(await normalizeSpotImage(Buffer.alloc(0)), { ok: false, error: "SPOT_MEDIA_FILE_REQUIRED" });
  assert.deepEqual(await normalizeSpotImage(Buffer.alloc(MAX_SPOT_UPLOAD_BYTES + 1)), { ok: false, error: "SPOT_MEDIA_TOO_LARGE" });
  assert.deepEqual(await normalizeSpotImage(Buffer.from("GIF89a")), { ok: false, error: "SPOT_MEDIA_UNSUPPORTED_TYPE" });
  assert.deepEqual(await normalizeSpotImage(Buffer.from([255, 216, 255])), { ok: false, error: "SPOT_MEDIA_INVALID_IMAGE" });
});

test("spot image validation enforces both edge and pixel limits", async () => {
  for (const [width, height] of [[6001, 10], [6000, 5000]]) {
    const png = await sharp({ create: { width, height, channels: 3, background: "red" } }).png().toBuffer();
    assert.deepEqual(await normalizeSpotImage(png), { ok: false, error: "SPOT_MEDIA_DIMENSIONS" });
  }
});

test("spot normalization honors orientation and strips EXIF GPS", async () => {
  const jpeg = await sharp({ create: { width: 30, height: 20, channels: 3, background: "red" } })
    .withMetadata({ orientation: 6 })
    .withExifMerge({ IFD3: { GPSLatitudeRef: "N", GPSLatitude: "19/1 25/1 0/1" } })
    .jpeg().toBuffer();
  assert.ok((await sharp(jpeg).metadata()).exif);
  const result = await normalizeSpotImage(jpeg);
  assert.equal(result.ok, true);
  const metadata = await sharp(result.data.bytes).metadata();
  assert.equal(metadata.format, "webp");
  assert.equal(metadata.exif, undefined);
  assert.equal(metadata.xmp, undefined);
  assert.equal(metadata.width, 20);
  assert.equal(metadata.height, 30);
});
