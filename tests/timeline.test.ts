import assert from "node:assert/strict";
import test from "node:test";
import { buildTimeline } from "../src/lib/timeline";

const event = (year: number, mileageKm: number | null = null) => ({ id: String(year), year, mileageKm, text: "Servicio" });

test("la bitácora ordena los eventos y muestra los años sin información", () => {
  const items = buildTimeline([event(2025), event(2018), event(2021), event(2020)]);
  assert.deepEqual(
    items.map((item) => (item.kind === "gap" ? [item.from, item.to] : item.year)),
    [2018, [2019, 2019], 2020, 2021, [2022, 2024], 2025],
  );
});

test("la bitácora no estima kilometrajes ni agrega huecos en los extremos", () => {
  assert.deepEqual(buildTimeline([]), []);
  assert.deepEqual(buildTimeline([event(1990)]), [{ kind: "event", ...event(1990) }]);
  const items = buildTimeline([event(2018, 50000), event(2019), event(2020, 70000)]);
  assert.deepEqual(items.map((item) => (item.kind === "event" ? item.mileageKm : "hueco")), [50000, null, 70000]);
});
