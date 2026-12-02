import assert from "node:assert/strict";
import { test } from "node:test";
import { CONTACT_MESSAGES, contactLoginHref, retryAfterText, validateContactMessage } from "../src/lib/contact";

test("el mensaje usa los mismos textos y límite que el servidor", () => {
  assert.equal(validateContactMessage("   "), CONTACT_MESSAGES.empty);
  assert.equal(validateContactMessage("a".repeat(1501)), CONTACT_MESSAGES.tooLong);
  assert.equal(validateContactMessage(`  ${"a".repeat(1500)}  `), null);
});

test("ingresar regresa al anuncio con el formulario abierto", () => {
  assert.equal(contactLoginHref("abc"), "/login?next=%2Fautos%2Fabc%3Fcontacto%3D1%23contacto");
});

test("retryAfterSeconds se redondea hacia arriba en palabras", () => {
  assert.equal(retryAfterText(undefined), "Espera unos minutos e inténtalo de nuevo.");
  assert.equal(retryAfterText(1), "Inténtalo de nuevo en 1 segundo.");
  assert.equal(retryAfterText(45), "Inténtalo de nuevo en 45 segundos.");
  assert.equal(retryAfterText(61), "Inténtalo de nuevo en 2 minutos.");
  assert.equal(retryAfterText(3600), "Inténtalo de nuevo en 1 hora.");
});
