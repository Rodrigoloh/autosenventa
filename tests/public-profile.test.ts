import assert from "node:assert/strict";
import test from "node:test";
import { initials, normalizeInstagram, toPublicProfile, validateProfileFields } from "../src/lib/public-profile";

test("Instagram: acepta @usuario y URL, rechaza lo inválido", () => {
  assert.equal(normalizeInstagram("@Drvn.MX"), "drvn.mx");
  assert.equal(normalizeInstagram("https://www.instagram.com/drvn_mx/?hl=es"), "drvn_mx");
  assert.equal(normalizeInstagram("dos palabras"), null);
  assert.equal(normalizeInstagram("punto..doble"), null);
  assert.equal(normalizeInstagram(""), null);
});

test("bio de hasta 280 caracteres", () => {
  assert.deepEqual(validateProfileFields({ bio: "x".repeat(280), cityId: null, instagram: "" }), {});
  assert.ok(validateProfileFields({ bio: "x".repeat(281), cityId: null, instagram: "" }).bio);
});

test("sin BR-25 no inventa datos", () => {
  const profile = toPublicProfile({ username: "prueba", display_name: null, joined_at: "2026-01-01T00:00:00Z" }, 3);
  assert.equal(profile.bio, null);
  assert.equal(profile.avatar, null);
  assert.deepEqual(profile.badges, []);
  assert.deepEqual(profile.counts, { published: 3, sold: null });
  assert.equal(initials({ displayName: "Ana López", username: "ana" }), "AL");
  assert.equal(initials({ displayName: null, username: "rodrigo" }), "RO");
});
