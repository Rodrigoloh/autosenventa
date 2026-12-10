"use client";

import { useId, useState } from "react";
import { MapPin } from "lucide-react";
import { useMunicipalitySearch } from "@/components/catalog/use-municipalities";
import { focusRing } from "@/components/ui/styles";
import { shortState, type MunicipalitySuggestion } from "@/lib/marketplace-location";
import { cn } from "@/lib/utils";
import { Campo } from "./piezas";
import type { Asistente } from "./tipos";

const etiqueta = (place: MunicipalitySuggestion) => `${place.name}, ${shortState(place.state)}`;

/**
 * Ubicación del asistente (BR-23): un solo selector de municipio, siempre de la lista (sin texto libre).
 * Guarda `municipalityId`; `city`/`stateRegion` toman los nombres oficiales para Esto entendimos, Revisar y la ficha.
 * Con ciudad leída del texto: una coincidencia se elige sola («de tu texto»); varias, se muestran; ninguna, queda escrita.
 */
export function CampoMunicipio({ ctx }: { ctx: Asistente }) {
  const { draft, set, detectados } = ctx;
  const id = useId();
  const listId = `${id}-municipios`;
  const [query, setQuery] = useState(() => (draft.municipalityId ? "" : draft.city));
  // Varias coincidencias de lo leído: se muestran hasta que el vendedor escribe otra cosa.
  const [buscando, setBuscando] = useState(false);
  const candidatos = buscando ? [] : ctx.candidatosMunicipio;
  const [active, setActive] = useState(-1);
  const search = useMunicipalitySearch(candidatos.length ? "" : query);
  const visible = candidatos.length ? candidatos : search.items;
  const detectado = Boolean(detectados.city);

  const elegir = (place: MunicipalitySuggestion) => {
    set({ municipalityId: place.id, city: place.name, stateRegion: place.state });
    setQuery(""); setBuscando(false); setActive(-1);
  };

  const error = ctx.serverErrors.location;
  return (
    <Campo etiqueta="Municipio" obligatorio detectado={detectado && Boolean(draft.municipalityId)} htmlFor={`${id}-campo`}>
      {draft.municipalityId ? (
        <div data-municipio={draft.municipalityId}
          className={cn("flex min-h-12 items-center gap-2.5 rounded-[0.75rem] border bg-[#171512] pr-1.5 pl-3.5", detectado ? "border-acento/45" : "border-linea")}>
          <MapPin className="size-4 shrink-0 text-arena" aria-hidden="true" />
          <span id={`${id}-campo`} className="min-w-0 flex-1 truncate text-base">{etiqueta({ id: draft.municipalityId, name: draft.city, state: draft.stateRegion })}</span>
          <button type="button" onClick={() => { set({ municipalityId: "", city: "", stateRegion: "" }); setQuery(""); setBuscando(true); }}
            className={cn("min-h-10 rounded-full px-3 text-sm text-arena underline-offset-4 hover:text-hueso hover:underline", focusRing)}>Cambiar</button>
        </div>
      ) : (
        <div>
          {candidatos.length ? <p className="mb-2 text-sm text-hueso">Encontramos varios. ¿Cuál es?</p> : null}
          <input id={`${id}-campo`} type="text" autoComplete="off" value={query} placeholder="Escribe tu municipio o alcaldía"
            role="combobox" aria-expanded={visible.length > 0} aria-controls={listId} aria-autocomplete="list"
            aria-activedescendant={active >= 0 && visible[active] ? `${listId}-${active}` : undefined}
            aria-invalid={error ? true : undefined}
            onChange={(event) => { setBuscando(true); setActive(-1); setQuery(event.target.value); }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" && visible.length) { event.preventDefault(); setActive((i) => (i + 1) % visible.length); }
              if (event.key === "ArrowUp" && visible.length) { event.preventDefault(); setActive((i) => (i <= 0 ? visible.length - 1 : i - 1)); }
              if (event.key === "Enter" && active >= 0 && visible[active]) { event.preventDefault(); elegir(visible[active]); }
            }}
            className={cn("min-h-12 w-full rounded-[0.75rem] border border-linea bg-[#171512] px-3.5 text-base text-hueso placeholder:text-tabaco focus:border-hueso/40", error && "border-peligro", focusRing)} />
          <ul id={listId} role="listbox" aria-label="Municipios" hidden={!visible.length}
            className="mt-1.5 max-h-72 overflow-y-auto rounded-[0.875rem] border border-linea bg-[#171512] py-1.5">
            {visible.map((place, index) => (
              <li key={place.id} id={`${listId}-${index}`} role="option" aria-selected={index === active}
                onPointerDown={(event) => { event.preventDefault(); elegir(place); }} onPointerEnter={() => setActive(index)}
                className={cn("flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 text-base", index === active ? "bg-hueso/8 text-hueso" : "text-arena")}>
                {etiqueta(place)}
              </li>
            ))}
          </ul>
          {query.trim().length >= 2 && !search.loading && !search.error && !visible.length
            ? <p className="mt-2 text-sm text-arena">No encontramos ese municipio. Revisa cómo se escribe.</p> : null}
          {search.error ? <p role="alert" className="mt-2 text-sm text-peligro">No pudimos buscar municipios. Inténtalo de nuevo.</p> : null}
          {error ? <p role="alert" className="mt-2 text-sm text-peligro">{error}</p> : null}
          {!error && query.trim() ? <p className="mt-2 text-sm text-arena">Elige tu municipio de la lista.</p> : null}
        </div>
      )}
    </Campo>
  );
}
