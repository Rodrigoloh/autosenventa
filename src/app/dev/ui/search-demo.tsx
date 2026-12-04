"use client";

import { SearchBox } from "@/components/search-box";
import { createMockSuggest } from "@/lib/search-suggestions";

const suggest = createMockSuggest([
  { brand: "Mercedes-Benz", models: ["280 SL", "380 SL", "190 E", "300 E"] },
  { brand: "Honda", models: ["NSX", "Civic", "Prelude"] },
  { brand: "Ford", models: ["Bronco", "Mustang"] },
  { brand: "Porsche", models: ["911", "944"] },
]);

/** Buscador del header con sugerencias simuladas (BR-18). Prueba «mer», «nsx» o «911». */
export function SearchDemo() {
  return <div className="max-w-md pb-64"><SearchBox suggest={suggest} /></div>;
}
