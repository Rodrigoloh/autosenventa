"use client";

import { useId, useState } from "react";
import { useMunicipalitySearch } from "@/components/catalog/use-municipalities";
import { focusRing } from "@/components/ui/styles";
import { shortState, type MunicipalitySuggestion } from "@/lib/marketplace-location";
import { cn } from "@/lib/utils";

const etiqueta = (place: MunicipalitySuggestion) => `${place.name}, ${shortState(place.state)}`;

/**
 * Municipio de la postulación: solo de la lista. Envía `city` («Saltillo, Coahuila») y `municipality_id`.
 * TODO(BR-36): Codex agrega municipality_id a apply_to_sell; hasta entonces la acción solo usa `city`.
 */
export function MunicipioPicker({ labelClass, fieldClass }: { labelClass: string; fieldClass: string }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<MunicipalitySuggestion | null>(null);
  const [active, setActive] = useState(-1);
  const search = useMunicipalitySearch(chosen ? "" : query);
  const items = chosen ? [] : search.items;
  const pick = (place: MunicipalitySuggestion) => { setChosen(place); setQuery(etiqueta(place)); setActive(-1); };
  return (
    <div className="relative">
      <label htmlFor={id} className={labelClass}>Municipio</label>
      <input id={id} role="combobox" aria-expanded={items.length > 0} aria-controls={`${id}-lista`} aria-autocomplete="list"
        value={query} autoComplete="off" placeholder="Saltillo, Coahuila" className={fieldClass}
        aria-invalid={query.trim().length > 0 && !chosen ? true : undefined}
        onChange={(event) => { setQuery(event.target.value); setChosen(null); setActive(-1); }}
        onKeyDown={(event) => {
          if (!items.length) return;
          if (event.key === "ArrowDown") { event.preventDefault(); setActive((index) => Math.min(items.length - 1, index + 1)); }
          if (event.key === "ArrowUp") { event.preventDefault(); setActive((index) => Math.max(0, index - 1)); }
          if (event.key === "Enter" && active >= 0) { event.preventDefault(); pick(items[active]); }
        }} />
      <input type="hidden" name="city" value={chosen ? etiqueta(chosen) : ""} />
      <input type="hidden" name="municipality_id" value={chosen?.id ?? ""} />
      {items.length ? (
        <ul id={`${id}-lista`} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-[0.75rem] border border-linea bg-carbon py-1 shadow-lg">
          {items.map((place, index) => (
            <li key={place.id} role="option" aria-selected={index === active}
              onMouseDown={(event) => { event.preventDefault(); pick(place); }}
              className={cn("cursor-pointer px-4 py-2.5 text-cuerpo", focusRing, index === active ? "bg-hueso/8" : "hover:bg-hueso/5")}>
              {place.name} <span className="text-nota text-arena">{shortState(place.state)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {query.trim() && !chosen ? <p className="mt-1.5 text-nota text-arena">Elige tu municipio de la lista.</p> : null}
    </div>
  );
}
