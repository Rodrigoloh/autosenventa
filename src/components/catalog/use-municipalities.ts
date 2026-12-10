"use client";

import { useEffect, useState } from "react";
import { searchMunicipalities } from "@/app/autos/location-actions";
import { CDMX_ALCALDIAS, isCdmxQuery, type MunicipalitySuggestion } from "@/lib/marketplace-location";

/** Texto comparable: sin acentos, minúsculas, espacios simples. */
export const normalizedPlace = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Busca municipios (desde 2 letras, 220 ms). «CDMX» / «Ciudad de México» devuelven sus 16 alcaldías. */
export async function findMunicipalities(query: string): Promise<MunicipalitySuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  return isCdmxQuery(q) ? CDMX_ALCALDIAS : searchMunicipalities(q);
}

export function useMunicipalitySearch(query: string) {
  const [result, setResult] = useState<{ query: string; items: MunicipalitySuggestion[]; error: boolean }>({ query: "", items: [], error: false });
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try { const items = await findMunicipalities(q); if (!cancelled) setResult({ query: q, items, error: false }); }
      catch { if (!cancelled) setResult({ query: q, items: [], error: true }); }
    }, 220);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query]);
  const current = query.trim().length >= 2 && result.query === query.trim();
  return { items: current ? result.items : [], error: current && result.error, loading: query.trim().length >= 2 && !current };
}

/**
 * Lo que el lector detectó («Querétaro», «Querétaro») contra el catálogo: coincidencias exactas de nombre (y de estado,
 * si lo hay). Una → se elige sola; varias → se muestran; ninguna → el buscador queda con el texto.
 */
export async function resolveDetectedPlace(city: string, state: string): Promise<MunicipalitySuggestion[]> {
  const results = await findMunicipalities(city);
  const name = normalizedPlace(city);
  const exact = results.filter((place) => normalizedPlace(place.name) === name);
  const sameState = state ? exact.filter((place) => normalizedPlace(place.state) === normalizedPlace(state)) : exact;
  return sameState.length ? sameState : exact;
}
