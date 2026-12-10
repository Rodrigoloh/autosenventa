"use client";

import { Slider } from "@base-ui/react/slider";
import { useEffect, useId, useRef, useState } from "react";
import { MapPin, X } from "lucide-react";
import { getMarketplaceTotal } from "@/app/autos/filter-actions";
import { focusRing } from "@/components/ui/styles";
import { BODY_STYLES } from "@/lib/listing-validation";
import {
  BUDGET_RANGES, ERA_RANGES, joinStyles, marketplaceHref, rangeLabel, rangeSpan, rangeValue, styleList,
  type MarketplaceFilters, type TransmissionKey,
} from "@/lib/marketplace-filters";
import { MARKETPLACE_RADII, matchStates, shortState, wholeStateLabel, type MunicipalitySuggestion, type PlaceChoice } from "@/lib/marketplace-location";
import { normalizedPlace, useMunicipalitySearch } from "./use-municipalities";
import { cn } from "@/lib/utils";
import { MunicipalityName } from "./municipality-name";

/** Lo que se edita en la hoja (móvil) y en la columna (escritorio). Texto, marca, modelo y orden se conservan. */
export type FilterDraft = {
  budget: string;
  era: string;
  transmission: TransmissionKey | "";
  style: string;
  location: PlaceChoice | null;
};

const NAME_KEY = (id: string) => `drvn:municipio:${id}`;
function rememberName(place: MunicipalitySuggestion) {
  try { sessionStorage.setItem(NAME_KEY(place.id), `${place.name}, ${place.state}`); } catch { /* sin almacenamiento: solo se pierde el nombre */ }
}

export function draftFromFilters(filters: MarketplaceFilters): FilterDraft {
  const location = filters.location;
  return {
    budget: filters.budget, era: filters.era, transmission: filters.transmission ?? "", style: filters.style,
    location: location && "municipalityId" in location ? { municipalityId: location.municipalityId, radiusKm: location.radiusKm, name: null }
      : location && "stateId" in location ? { stateId: location.stateId, name: null } : null,
  };
}

export const EMPTY_DRAFT: FilterDraft = { budget: "", era: "", transmission: "", style: "", location: null };

export function applyDraft(filters: MarketplaceFilters, draft: FilterDraft): MarketplaceFilters {
  return {
    ...filters, budget: draft.budget, era: draft.era, transmission: draft.transmission, style: draft.style, page: 1,
    location: !draft.location ? undefined : "stateId" in draft.location ? { stateId: draft.location.stateId }
      : { municipalityId: draft.location.municipalityId, radiusKm: draft.location.radiusKm },
  };
}

export function draftHref(filters: MarketplaceFilters, draft: FilterDraft) {
  return marketplaceHref(applyDraft(filters, draft), 1);
}

export function useDraft(filters: MarketplaceFilters) {
  return useState(() => draftFromFilters(filters));
}

/** Total en vivo con espera de 300 ms; null mientras carga. */
export function useLiveTotal(filters: MarketplaceFilters, draft: FilterDraft, initial: number) {
  const [total, setTotal] = useState<number | null>(initial);
  const first = useRef(true);
  const key = draftHref(filters, draft);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    let cancelled = false;
    setTotal(null);
    const timer = setTimeout(async () => {
      const next = applyDraft(filters, draft);
      try {
        const count = await getMarketplaceTotal({
          q: next.q, brand: next.brand, model: next.model, style: next.style, budget: next.budget, era: next.era,
          transmission: next.transmission, location: next.location,
          yearMin: next.yearMin, yearMax: next.yearMax, priceMin: next.priceMin, priceMax: next.priceMax,
        });
        if (!cancelled) setTotal(count);
      } catch { if (!cancelled) setTotal(null); }
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
    // `key` resume filtros y borrador: así no se repite la consulta por objetos nuevos con lo mismo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return total;
}

export function totalLabel(total: number | null) {
  if (total === null) return "Contando…";
  if (total === 0) return "Sin autos con estos filtros";
  return `Ver ${total} ${total === 1 ? "auto" : "autos"}`;
}

const label = "etiqueta text-meta text-tabaco";
const mxnShort = (value: number) => value >= 1_000_000 ? `$${value / 1_000_000} M` : `$${value / 1000} mil`;
const mxnFull = (value: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(value);

type Range = { key: string; label: string; min: number | null; max: number | null };

/**
 * Slider doble sobre los tramos de BR-17: cada marca es un límite de tramo, así el valor siempre
 * se puede expresar como tramos contiguos. Teclado: flechas mueven un tramo, Inicio/Fin van al extremo.
 */
function RangeSlider({ title, ranges, value, onChange, any, format, marks }: {
  title: string; ranges: readonly Range[]; value: string; onChange: (value: string) => void;
  any: string; format: (value: number) => string; marks: string[];
}) {
  const span = rangeSpan(ranges, value) ?? [0, ranges.length - 1];
  const edge = (boundary: number) => (boundary === 0 ? null : boundary === ranges.length ? null : ranges[boundary].min);
  const text = (boundary: number, index: number) => {
    const amount = edge(boundary);
    if (amount === null) return index === 0 ? "Sin mínimo" : "Sin máximo";
    return format(amount);
  };
  const summary = value ? rangeLabel(ranges, value, format) : any;
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p id={id} className={label}>{title}</p>
        <p aria-hidden="true" className="text-nota text-hueso tabular-nums">{summary}</p>
      </div>
      <Slider.Root aria-labelledby={id} value={[span[0], span[1] + 1]} min={0} max={ranges.length} step={1} minStepsBetweenValues={1} largeStep={1}
        thumbAlignment="edge"
        onValueChange={(next) => { const [low, high] = next as number[]; onChange(rangeValue(ranges, low, high - 1)); }}
        className="mt-2">
        <Slider.Control className="relative flex h-9 touch-none items-center select-none">
          <Slider.Track className="relative h-0.5 w-full rounded-full bg-hueso/20">
            <Slider.Indicator className="rounded-full bg-hueso" />
            {[0, 1].map((index) => (
              <Slider.Thumb key={index} index={index}
                getAriaLabel={(thumb) => (thumb === 0 ? `${title}: mínimo` : `${title}: máximo`)}
                getAriaValueText={(_, boundary, thumb) => text(boundary, thumb)}
                className="size-5.5 rounded-full bg-hueso shadow-[0_1px_4px_rgb(0_0_0/0.5)] outline-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-acento" />
            ))}
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <div aria-hidden="true" className="etiqueta mt-1 flex justify-between text-[0.625rem] text-tabaco">
        {marks.map((mark, index) => <span key={index} className={cn(index > 0 && index < marks.length - 1 && "max-[380px]:invisible")}>{mark}</span>)}
      </div>
    </div>
  );
}

export function PriceSlider({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <RangeSlider title="Precio" ranges={BUDGET_RANGES} value={value} onChange={onChange} any="Cualquier precio" format={mxnFull}
    marks={["$0", ...BUDGET_RANGES.slice(1).map((range) => mxnShort(range.min!)), "Más"]} />;
}

export function EraSlider({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <RangeSlider title="Época" ranges={ERA_RANGES} value={value} onChange={onChange} any="Cualquier año" format={String}
    marks={["Antes", ...ERA_RANGES.slice(1).map((range) => String(range.min)), "Hoy"]} />;
}

/** Selector de tres opciones: Todas, Manual, Automática. */
export function TransmissionSelector({ value, onChange }: { value: TransmissionKey | ""; onChange: (value: TransmissionKey | "") => void }) {
  const options: Array<{ key: TransmissionKey | ""; label: string }> = [{ key: "", label: "Todas" }, { key: "manual", label: "Manual" }, { key: "automatica", label: "Automática" }];
  return (
    <fieldset>
      <legend className={cn(label, "mb-2.5")}>Transmisión</legend>
      <div className="grid grid-cols-3 gap-1 rounded-full bg-noche p-1 lg:bg-tarjeta">
        {options.map((option) => (
          <button key={option.key || "todas"} type="button" aria-pressed={value === option.key} onClick={() => onChange(option.key)}
            className={cn("h-9.5 rounded-full text-nota transition-colors", value === option.key ? "bg-hueso font-medium text-noche" : "text-arena hover:text-hueso", focusRing)}>
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Selección múltiple (BR-34): el valor es «Coupé,Sedán»; cada chip se activa o desactiva solo. */
export function StyleChips({ value, onChange, legend = "Estilo" }: { value: string; onChange: (value: string) => void; legend?: string }) {
  const selected = styleList(value);
  const isOn = (style: string) => selected.some((item) => item.toLocaleLowerCase("es-MX") === style.toLocaleLowerCase("es-MX"));
  return (
    <fieldset>
      <legend className={cn(label, "mb-2.5")}>{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {BODY_STYLES.map((style) => {
          const on = isOn(style);
          return (
            <button key={style} type="button" aria-pressed={on}
              onClick={() => onChange(joinStyles(on ? selected.filter((item) => item.toLocaleLowerCase("es-MX") !== style.toLocaleLowerCase("es-MX")) : [...selected, style]))}
              className={cn("inline-flex h-9 items-center rounded-full border px-3.5 text-nota transition-colors", on ? "border-hueso bg-hueso text-noche" : "border-hueso/16 text-hueso hover:border-hueso/40", focusRing)}>
              {style}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Ubicación: municipio (combobox, desde 2 letras) y radio. Sin municipio no hay radio. */
type PlaceOption =
  | { kind: "state"; key: string; stateId: string; label: string }
  | { kind: "place"; key: string; place: MunicipalitySuggestion };

/**
 * Ubicación: municipio (con radio, BR-23) o estado completo (BR-35). Al buscar un estado o «CDMX», la primera opción es
 * «Todo <estado>» / «Toda la CDMX» y después sus municipios. Sin elegir de la lista no hay filtro.
 * `onPending`: texto escrito sin elegir (o ""). `inline`: la lista ocupa su lugar en el flujo y no tapa los botones.
 */
export function LocationPicker({ value, onChange, onPending, inline = false, invalid = false }: {
  value: FilterDraft["location"]; onChange: (value: FilterDraft["location"]) => void;
  onPending?: (text: string) => void; inline?: boolean; invalid?: boolean;
}) {
  const id = useId();
  const listId = `${id}-municipios`;
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const search = useMunicipalitySearch(query);
  const options: PlaceOption[] = query.trim().length >= 2 ? [
    ...matchStates(query).map((state) => ({ kind: "state" as const, key: `estado-${state.id}`, stateId: state.id, label: wholeStateLabel(state.id) })),
    ...search.items.map((place) => ({ kind: "place" as const, key: place.id, place })),
  ] : [];

  useEffect(() => { onPending?.(value ? "" : query.trim()); }, [query, value, onPending]);
  const pick = (option: PlaceOption) => {
    if (option.kind === "state") onChange({ stateId: option.stateId, name: option.label });
    else {
      rememberName(option.place);
      // Radio por defecto: 50 km (también al pasar de un estado a un municipio).
      onChange({ municipalityId: option.place.id, radiusKm: value && "radiusKm" in value ? value.radiusKm : 50, name: `${option.place.name}, ${shortState(option.place.state)}` });
    }
    setQuery(""); setActive(-1);
  };
  // Texto que coincide exactamente con un solo municipio: se elige solo al pulsar Enter.
  const exact = options.filter((option) => option.kind === "place" && normalizedPlace(option.place.name) === normalizedPlace(query));

  return (
    <fieldset>
      <legend className={cn(label, "mb-2.5")}>Ubicación</legend>
      {value ? (
        <div className="flex min-h-11.5 items-center gap-2.5 rounded-[0.75rem] border border-hueso/16 pr-1.5 pl-3.5">
          <MapPin className="size-4 shrink-0 text-arena" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-nota text-hueso">
            {"stateId" in value ? wholeStateLabel(value.stateId) : <>Cerca de {value.name ?? <MunicipalityName id={value.municipalityId} />}</>}
          </span>
          <button type="button" aria-label="Quitar ubicación" onClick={() => onChange(null)} className={cn("grid size-8 shrink-0 place-items-center rounded-full text-arena hover:text-hueso", focusRing)}>
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="relative">
          <label htmlFor={`${id}-campo`} className="sr-only">Municipio</label>
          <input id={`${id}-campo`} type="text" autoComplete="off" value={query} placeholder="Escribe un municipio o un estado"
            role="combobox" aria-expanded={options.length > 0} aria-controls={listId} aria-autocomplete="list"
            aria-activedescendant={active >= 0 && options[active] ? `${listId}-${active}` : undefined}
            onChange={(event) => { setActive(-1); setQuery(event.target.value); }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" && options.length) { event.preventDefault(); setActive((i) => (i + 1) % options.length); }
              if (event.key === "ArrowUp" && options.length) { event.preventDefault(); setActive((i) => (i <= 0 ? options.length - 1 : i - 1)); }
              if (event.key === "Enter" && active >= 0 && options[active]) { event.preventDefault(); pick(options[active]); }
              else if (event.key === "Enter" && exact.length === 1) { event.preventDefault(); pick(exact[0]); }
              if (event.key === "Escape") { setQuery(""); setActive(-1); }
            }}
            aria-invalid={invalid || undefined} aria-describedby={invalid ? `${id}-elige` : undefined}
            className={cn("h-11.5 w-full rounded-[0.75rem] border border-hueso/16 bg-campo px-3.5 text-nota text-hueso placeholder:text-tabaco focus:border-hueso/40", invalid && "border-peligro", focusRing)} />
          <ul id={listId} role="listbox" aria-label="Municipios" hidden={!options.length}
            className={cn(inline ? "relative" : "absolute inset-x-0 top-full z-50", "mt-1.5 max-h-64 overflow-y-auto rounded-[0.875rem] border border-hueso/10 bg-tarjeta py-1.5 shadow-[0_18px_40px_rgb(0_0_0/0.5)]")}>
            {options.map((option, index) => (
              <li key={option.key} id={`${listId}-${index}`} role="option" aria-selected={index === active} data-estado={option.kind === "state" ? option.stateId : undefined}
                onPointerDown={(event) => { event.preventDefault(); pick(option); }} onPointerEnter={() => setActive(index)}
                className={cn("flex cursor-pointer items-baseline justify-between gap-3 px-4 py-2.5 text-nota", index === active ? "bg-hueso/8 text-hueso" : "text-arena",
                  option.kind === "state" && "font-medium text-hueso")}>
                {option.kind === "state" ? <span className="min-w-0 truncate">{option.label}</span> : (
                  <><span className="min-w-0 truncate">{option.place.name}</span><span className="etiqueta shrink-0 text-meta text-tabaco">{shortState(option.place.state)}</span></>
                )}
              </li>
            ))}
          </ul>
          {search.error ? <p role="alert" className="ayuda mt-2 text-peligro">No pudimos buscar municipios. Inténtalo de nuevo.</p> : null}
          {invalid ? <p id={`${id}-elige`} role="alert" className="ayuda mt-2 text-peligro">Elige un municipio de la lista.</p> : null}
        </div>
      )}
      {value && "radiusKm" in value ? (
        <div role="radiogroup" aria-label="Radio de búsqueda" className="mt-3 flex flex-wrap gap-1.5">
          {MARKETPLACE_RADII.map((radius) => (
            <button key={radius} type="button" role="radio" aria-checked={value.radiusKm === radius} onClick={() => onChange({ ...value, radiusKm: radius })}
              className={cn("etiqueta inline-flex h-8 items-center rounded-full border px-3 text-meta transition-colors", value.radiusKm === radius ? "border-hueso bg-hueso text-noche" : "border-hueso/16 text-arena hover:text-hueso", focusRing)}>
              {radius} km
            </button>
          ))}
        </div>
      ) : null}
    </fieldset>
  );
}

/** Los cuatro controles en el orden de Movil-Explorar. */
export function FilterFields({ draft, setDraft, className }: { draft: FilterDraft; setDraft: (update: (draft: FilterDraft) => FilterDraft) => void; className?: string }) {
  const set = <K extends keyof FilterDraft>(key: K) => (value: FilterDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  return (
    <div className={cn("divide-y divide-linea", className)}>
      <div className="pb-5"><PriceSlider value={draft.budget} onChange={set("budget")} /></div>
      <div className="py-5"><TransmissionSelector value={draft.transmission} onChange={set("transmission")} /></div>
      <div className="py-5"><StyleChips value={draft.style} onChange={set("style")} /></div>
      <div className="py-5"><EraSlider value={draft.era} onChange={set("era")} /></div>
      <div className="pt-5"><LocationPicker value={draft.location} onChange={set("location")} /></div>
    </div>
  );
}
