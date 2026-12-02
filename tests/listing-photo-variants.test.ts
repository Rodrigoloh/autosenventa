import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { buildListingPhotoVariants, PUBLIC_LISTING_PHOTO_TTL } from "../src/lib/listing-photo-variants";

test("photo variants remove EXIF/GPS, respect orientation and generate a 4:3 card", async () => {
  const jpeg = await sharp({create:{width:900,height:1200,channels:3,background:"purple"}})
    .withMetadata({orientation:6}).withExifMerge({IFD3:{GPSLatitudeRef:"N",GPSLatitude:"19/1 25/1 0/1"}})
    .jpeg().toBuffer();
  assert.ok((await sharp(jpeg).metadata()).exif);
  const variants = await buildListingPhotoVariants(jpeg);
  assert.deepEqual(variants.map(({kind,width,height}) => [kind,width,height]), [
    ["gallery",1200,900],["detail",1200,900],["card",880,660],["thumbnail",560,420],
  ]);
  for (const variant of variants) {
    const metadata = await sharp(variant.data).metadata();
    assert.equal(metadata.format,"webp");
    assert.equal(metadata.exif,undefined);
    assert.equal(metadata.xmp,undefined);
  }
  assert.equal(PUBLIC_LISTING_PHOTO_TTL,7200);
});

test("legacy size fixtures do not upscale, and AVIF encoding is optional", async () => {
  const png = await sharp({create:{width:32,height:20,channels:3,background:"blue"}}).png().toBuffer();
  for (const output of await buildListingPhotoVariants(png,"avif")) {
    assert.ok(output.width<=32 && output.height<=20);
    const metadata = await sharp(output.data).metadata();
    assert.equal(metadata.compression,"av1");
  }
});

test("a vertical cover preserves the whole frame while card and thumb crop to 4:3", async () => {
  const photo = await sharp({create:{width:1200,height:1800,channels:3,background:"orange"}}).webp().toBuffer();
  const result = await buildListingPhotoVariants(photo);
  assert.deepEqual(result.map(({kind,width,height})=>[kind,width,height]), [
    ["gallery",1200,1800],["detail",1147,1720],["card",880,660],["thumbnail",560,420],
  ]);
});
