import assert from "node:assert/strict";
import test from "node:test";
import { checkProfileImage, mockProfileOwner, PROFILE_IMAGE_MAX_BYTES } from "../src/lib/public-profile";

test("the final avatar and cover Blob is limited to 4 MiB", async () => {
  assert.equal(PROFILE_IMAGE_MAX_BYTES, 4 * 1024 * 1024);
  assert.equal(checkProfileImage(new Blob([new Uint8Array(PROFILE_IMAGE_MAX_BYTES)])), null);
  assert.equal(checkProfileImage(new Blob([new Uint8Array(PROFILE_IMAGE_MAX_BYTES + 1)])), "TOO_LARGE");
  assert.deepEqual(await mockProfileOwner.uploadImage("cover", new Blob([new Uint8Array(PROFILE_IMAGE_MAX_BYTES + 1)])), { ok: false, error: "TOO_LARGE" });
});
