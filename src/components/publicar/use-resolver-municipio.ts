"use client";

import { useEffect, useRef, useState } from "react";
import { resolveDetectedPlace } from "@/components/catalog/use-municipalities";
import type { PublishDraft } from "@/lib/br28-draft";
import type { MunicipalitySuggestion } from "@/lib/marketplace-location";

/**
 * Ciudad y estado escritos (por el lector o de un borrador viejo) sin municipio elegido: una coincidencia exacta se
 * elige sola y conserva «de tu texto»; varias quedan como candidatos para que el vendedor elija; ninguna, nada
 * (el buscador de la tarjeta arranca con el texto). Vive en el asistente porque «Esto entendimos» ya muestra el resultado.
 */
export function useResolverMunicipio(
  draft: PublishDraft,
  set: (patch: Partial<PublishDraft>, opciones?: { conservarDetectados?: boolean }) => void,
) {
  const [candidatos, setCandidatos] = useState<{ clave: string; lugares: MunicipalitySuggestion[] }>({ clave: "", lugares: [] });
  const resuelto = useRef("");
  const clave = draft.municipalityId || !draft.city.trim() ? "" : `${draft.city}|${draft.stateRegion}`;
  useEffect(() => {
    if (!clave || resuelto.current === clave) return;
    resuelto.current = clave;
    const [city, state] = clave.split("|");
    let cancelado = false;
    void resolveDetectedPlace(city, state).then((lugares) => {
      if (cancelado) return;
      if (lugares.length === 1) set({ municipalityId: lugares[0].id, city: lugares[0].name, stateRegion: lugares[0].state }, { conservarDetectados: true });
      else setCandidatos({ clave, lugares });
    }).catch(() => { /* Sin red: el vendedor busca a mano. */ });
    return () => { cancelado = true; resuelto.current = ""; };
  }, [clave, set]);
  return candidatos.clave === clave ? candidatos.lugares : [];
}
