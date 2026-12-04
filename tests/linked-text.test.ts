import assert from "node:assert/strict";
import test from "node:test";
import { splitLinks } from "../src/components/patterns/linked-text";

test("las URLs se vuelven enlaces con el dominio como etiqueta", () => {
  const long = `https://commons.wikimedia.org/wiki/File:${"x".repeat(300)}.jpg`;
  assert.deepEqual(splitLinks(`Fotos: ${long}. Más texto`), [
    { text: "Fotos: " }, { href: long, host: "commons.wikimedia.org" }, { text: ". Más texto" },
  ]);
  assert.deepEqual(splitLinks("Ver (https://www.example.com/a)"), [{ text: "Ver (" }, { href: "https://www.example.com/a", host: "example.com" }, { text: ")" }]);
  assert.deepEqual(splitLinks("sin enlaces"), [{ text: "sin enlaces" }]);
});
