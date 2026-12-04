/**
 * Sugerencias del buscador (BR-18). El tipo replica `Suggestion` de @/lib/marketplace-filters en
 * origin/backend/br-18. Cuando BR-18 esté en main, `suggestionSource` pasa a ser `getSuggestions`
 * de @/app/autos/filter-actions; mientras tanto es null y el buscador funciona sin sugerencias.
 */
export type Suggestion =
  | { kind: "brand"; id: string; label: string }
  | { kind: "model"; id: string; label: string; brand: { id: string; label: string } };

export type SuggestFn = (query: string) => Promise<Suggestion[]>;

export const SUGGEST_MIN_CHARS = 2;
export const SUGGEST_MAX = 8;

export const suggestionSource: SuggestFn | null = null;

/** Enlace al catálogo con la etiqueta de marca y modelo. */
export function suggestionHref(suggestion: Suggestion) {
  const params: Record<string, string> = suggestion.kind === "brand"
    ? { marca: suggestion.label }
    : { marca: suggestion.brand.label, modelo: suggestion.label };
  return `/autos?${new URLSearchParams(params)}`;
}

/** Simulado para /dev/ui: filtra una lista fija igual que lo haría el servidor. */
export function createMockSuggest(catalog: Array<{ brand: string; models: string[] }>): SuggestFn {
  const norm = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return async (query) => {
    const q = norm(query.trim());
    if (q.length < SUGGEST_MIN_CHARS) return [];
    const out: Suggestion[] = [];
    catalog.forEach(({ brand, models }, b) => {
      const brandRef = { id: `b${b}`, label: brand };
      if (norm(brand).includes(q)) out.push({ kind: "brand", ...brandRef });
      models.forEach((model, m) => { if (norm(`${brand} ${model}`).includes(q)) out.push({ kind: "model", id: `m${b}-${m}`, label: model, brand: brandRef }); });
    });
    return out.slice(0, SUGGEST_MAX);
  };
}
