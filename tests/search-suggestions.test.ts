import assert from "node:assert/strict";
import test from "node:test";
import { createMockSuggest, suggestionHref } from "../src/lib/search-suggestions";

const suggest = createMockSuggest([{ brand: "Mercedes-Benz", models: ["280 SL", "190 E"] }, { brand: "Honda", models: ["NSX", "Civic"] }]);

test("desde 2 caracteres, hasta 8, y enlaces por etiqueta", async () => {
  assert.deepEqual(await suggest("m"), []);
  const result = await suggest("merc");
  assert.equal(result[0].kind, "brand");
  assert.equal(suggestionHref(result[0]), "/autos?marca=Mercedes-Benz");
  const [nsx] = await suggest("nsx");
  assert.equal(suggestionHref(nsx), "/autos?marca=Honda&modelo=NSX");
});
