import assert from "node:assert/strict";
import { test } from "node:test";
import { CONTACT_MESSAGE_MAX, contactSellerInputSchema } from "../src/lib/contact-seller-contract";

test("contact accepts 1500 characters and returns actionable Spanish validation", () => {
  const input = {
    listingId: "e1020000-0000-4000-8000-000000000002",
    idempotencyKey: "e1020000-0000-4000-8000-000000000003",
  };
  assert.equal(contactSellerInputSchema.parse({ ...input, message: ` ${"a".repeat(CONTACT_MESSAGE_MAX)} ` }).message.length, 1500);
  for (const [message, expected] of [
    ["   ", "Escribe tu mensaje antes de enviarlo."],
    ["a".repeat(CONTACT_MESSAGE_MAX + 1), "Tu mensaje debe tener como máximo 1,500 caracteres."],
  ]) {
    const result = contactSellerInputSchema.safeParse({ ...input, message });
    assert.equal(result.success, false);
    assert.deepEqual(result.error.issues[0].path, ["message"]);
    assert.equal(result.error.issues[0].message, expected);
  }
});
