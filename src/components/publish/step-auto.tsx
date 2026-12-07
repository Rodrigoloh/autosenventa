"use client";

import { ChevronRight, Search } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { focusRing } from "@/components/ui/styles";
import { BODY_STYLES, DRIVETRAINS, FUEL_TYPES, TRANSMISSIONS } from "@/lib/listing-validation";
import { MEXICAN_STATES } from "@/lib/mexican-states";
import { cn } from "@/lib/utils";
import { BottomSheet, control, FieldShell, NumberField, Segmented, SegmentedField, SelectField, TextField } from "./fields";
import type { TaxonomyItem, WizardContext } from "./types";
import { PegaDescripcion } from "./pega-descripcion";

const fold = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const asOptions = (values: readonly string[]) => values.map((value) => [value, value] as const);
const YEAR_MAX = new Date().getFullYear() + 1;

/** Botón que abre la hoja de marca o modelo; se ve como un campo. */
function PickerButton({ field, label, value, placeholder, onOpen, error, disabled, help }: {
  field: string; label: string; value: string; placeholder: string; onOpen: () => void; error?: string; disabled?: boolean; help?: React.ReactNode;
}) {
  const id = useId();
  return (
    <FieldShell field={field} label={label} required error={error} help={help} labelFor={id}>
      <button id={id} type="button" onClick={onOpen} disabled={disabled} aria-haspopup="dialog" data-invalid={error ? "true" : undefined}
        aria-describedby={error ? `error-${field}` : undefined}
        className={cn(control, "flex items-center justify-between gap-3 text-left disabled:opacity-50", !value && "text-tabaco", error && "border-peligro bg-peligro-suave/40")}>
        <span className="min-w-0 truncate">{value || placeholder}</span>
        <ChevronRight className="size-5 shrink-0 text-arena" aria-hidden="true" />
      </button>
    </FieldShell>
  );
}

/**
 * Hoja con buscador. Sin texto muestra sugerencias; con texto, coincidencias por prefijo y por palabra, sin acentos.
 * Si nada coincide exactamente, «Usar "X"» permite escribir uno nuevo, que se revisa antes de publicar.
 */
function SearchSheet({ open, onOpenChange, title, items, suggestions, onPick, onCustom, noun }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; items: TaxonomyItem[]; suggestions: TaxonomyItem[];
  onPick: (item: TaxonomyItem) => void; onCustom: (name: string) => void; noun: string;
}) {
  const [query, setQuery] = useState("");
  const clean = fold(query);
  const results = useMemo(() => {
    if (!clean) return suggestions;
    const starts = items.filter((item) => fold(item.name).startsWith(clean));
    const words = items.filter((item) => !starts.includes(item) && fold(item.name).split(/[\s-]+/).some((word) => word.startsWith(clean)));
    return [...starts, ...words].slice(0, 30);
  }, [clean, items, suggestions]);
  const exact = items.some((item) => fold(item.name) === clean);
  const close = (next: boolean) => { if (!next) setQuery(""); onOpenChange(next); };
  return (
    <BottomSheet open={open} onOpenChange={close} title={title}>
      <div className="sticky top-0 z-10 -mx-5 bg-carbon px-5 pb-3">
        <div className={cn(control, "flex items-center gap-2.5 focus-within:border-hueso")}>
          <Search className="size-5 shrink-0 text-arena" aria-hidden="true" />
          <input type="search" autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Buscar ${noun}`}
            aria-label={`Buscar ${noun}`} enterKeyHint="search" autoComplete="off" maxLength={80}
            className="min-h-11 w-full bg-transparent text-base text-hueso outline-none placeholder:text-tabaco" />
        </div>
      </div>
      {!clean && suggestions.length ? <p className="etiqueta mt-1 mb-1 text-meta text-tabaco">Sugerencias</p> : null}
      <ul className="divide-y divide-linea" aria-label={clean ? "Resultados" : "Sugerencias"}>
        {results.map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => { onPick(item); close(false); }} className={cn("flex min-h-13 w-full items-center text-left text-base", focusRing)}>{item.name}</button>
          </li>
        ))}
      </ul>
      {clean && !exact ? (
        <div className="mt-3 rounded-[0.875rem] border border-hueso/10 bg-tarjeta p-4">
          {!results.length ? <p className="mb-3 text-nota text-arena">No encontramos «{query.trim()}» en el catálogo.</p> : null}
          <button type="button" onClick={() => { onCustom(query.trim()); close(false); }} className={cn("flex min-h-12 w-full items-center justify-between gap-3 rounded-full bg-hueso px-5 text-base text-noche", focusRing)}>
            <span className="truncate">Usar «{query.trim()}»</span><ChevronRight className="size-5 shrink-0" aria-hidden="true" />
          </button>
          <p className="ayuda mt-2">Lo revisaremos antes de publicar.</p>
        </div>
      ) : null}
    </BottomSheet>
  );
}

export function StepAuto({ ctx }: { ctx: WizardContext }) {
  const { draft, set, errorFor } = ctx;
  const [sheet, setSheet] = useState<"brand" | "model" | null>(null);
  const brand = ctx.brands.find((item) => item.id === draft.brandId);
  const model = ctx.models.find((item) => item.id === draft.modelId);
  const brandModels = ctx.models.filter((item) => item.brand_id === draft.brandId);
  const popular = ctx.popularBrandIds.map((id) => ctx.brands.find((item) => item.id === id)).filter((item): item is TaxonomyItem => Boolean(item));
  const custom = Boolean(draft.customBrand || draft.customModel);
  const yearError = draft.year !== null && (draft.year < 1886 || draft.year > YEAR_MAX) ? `Escribe un año entre 1886 y ${YEAR_MAX}.` : errorFor("year");

  return (
    <div className="space-y-7">
      <PegaDescripcion ctx={ctx} />
      <section className="space-y-5" aria-label="Identificación">
        <PickerButton field="brand" label="Marca" value={brand?.name ?? draft.customBrand} placeholder="Elige la marca" onOpen={() => setSheet("brand")} error={errorFor("brand")} />
        <PickerButton field="model" label="Modelo" value={model?.name ?? draft.customModel} placeholder={brand || draft.customBrand ? "Elige el modelo" : "Primero elige la marca"}
          onOpen={() => setSheet("model")} error={errorFor("model")} disabled={!brand && !draft.customBrand} />
        {custom ? <p className="flex gap-2.5 rounded-[0.75rem] border border-aviso/40 bg-aviso-suave px-4 py-3 text-nota text-hueso"><span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-aviso" />Lo revisaremos antes de publicar.</p> : null}
        <TextField field="variant" label="Versión" value={draft.variant} onChange={(variant) => set({ variant })} placeholder="Por ejemplo: GT, Turbo, Limited" maxLength={100} />
        <NumberField field="year" label="Año" value={draft.year} onChange={(year) => set({ year })} required grouping={false} maxDigits={4} placeholder="1994" error={yearError} />
        <NumberField field="mileage" label="Kilometraje" value={draft.mileage} required maxDigits={8} placeholder="0"
          onChange={(mileage) => set({ mileage })} error={errorFor("mileage")}
          suffix={<Segmented compact label="Unidad" value={draft.mileageUnit} onChange={(mileageUnit) => set({ mileageUnit })} options={[["km", "km"], ["mi", "millas"]] as const} />}
          help={draft.mileageUnit === "mi" && draft.mileage ? `Se publica como ${new Intl.NumberFormat("es-MX").format(Math.round(draft.mileage * 1.609344))} km.` : undefined} />
        <NumberField field="price" label="Precio" value={draft.priceMxn} onChange={(priceMxn) => set({ priceMxn })} required prefix="$" suffix={<span className="etiqueta pr-2 text-meta text-tabaco">MXN</span>} maxDigits={10} placeholder="0" error={errorFor("price")} />
        <FieldShell as="fieldset" field="location" label="Ubicación" required error={errorFor("location")}>
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={draft.city} onChange={(event) => set({ city: event.target.value })} placeholder="Ciudad" aria-label="Ciudad" autoComplete="address-level2"
              enterKeyHint="next" maxLength={100} aria-invalid={errorFor("location") && !draft.city.trim() ? true : undefined} className={control} />
            <select value={draft.stateRegion} onChange={(event) => set({ stateRegion: event.target.value })} aria-label="Estado"
              aria-invalid={errorFor("location") && !draft.stateRegion ? true : undefined} className={cn(control, !draft.stateRegion && "text-tabaco")}>
              <option value="">Estado</option>
              {/* Un estado escrito antes del asistente se conserva aunque no esté en la lista. */}
              {[...(draft.stateRegion && !(MEXICAN_STATES as readonly string[]).includes(draft.stateRegion) ? [draft.stateRegion] : []), ...MEXICAN_STATES]
                .map((state) => <option key={state} value={state}>{state}</option>)}
            </select>
          </div>
        </FieldShell>
        <SegmentedField field="transmission" label="Transmisión" required value={draft.transmission} onChange={(transmission) => set({ transmission })}
          options={asOptions(TRANSMISSIONS)} error={errorFor("transmission")} />
        <NumberField field="transmissionSpeeds" label="Velocidades" value={draft.transmissionSpeeds} onChange={(transmissionSpeeds) => set({ transmissionSpeeds })}
          grouping={false} maxDigits={2} placeholder="Ej. 6" help="Opcional. De 3 a 10." error={errorFor("transmissionSpeeds")} />
      </section>

      <section className="space-y-5 border-t border-linea pt-7" aria-labelledby="ficha-tecnica">
        <div>
          <h2 id="ficha-tecnica" className="text-guia text-hueso">Ficha técnica</h2>
          <p className="mt-1 text-nota text-arena">Ayuda a que te encuentren en los filtros. Puedes completarla después.</p>
        </div>
        <TextField field="engine" label="Motor" value={draft.engine} onChange={(engine) => set({ engine })} placeholder="Por ejemplo: 2.0 L, 4 cilindros" maxLength={120} />
        <SegmentedField field="fuelType" label="Combustible" value={draft.fuelType} onChange={(fuelType) => set({ fuelType })} options={asOptions(FUEL_TYPES)} />
        <SegmentedField field="bodyStyle" label="Carrocería" value={draft.bodyStyle} onChange={(bodyStyle) => set({ bodyStyle })} options={asOptions(BODY_STYLES)} />
        <SegmentedField field="drivetrain" label="Tracción" value={draft.drivetrain} onChange={(drivetrain) => set({ drivetrain })} options={asOptions(DRIVETRAINS)} />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField field="exteriorColor" label="Color exterior" value={draft.exteriorColor} onChange={(exteriorColor) => set({ exteriorColor })} maxLength={60} />
          <TextField field="interiorColor" label="Color interior" value={draft.interiorColor} onChange={(interiorColor) => set({ interiorColor })} maxLength={60} />
        </div>
        {ctx.categories.length ? (
          <SelectField field="category" label="Categoría" value={draft.categoryId === null ? "" : String(draft.categoryId)} placeholder="Elige una categoría"
            onChange={(value) => set({ categoryId: value ? Number(value) : null })} options={ctx.categories.map((item) => [String(item.id), item.name] as const)} />
        ) : null}
      </section>

      <SearchSheet open={sheet === "brand"} onOpenChange={(open) => setSheet(open ? "brand" : null)} title="Marca" noun="marca"
        items={ctx.brands} suggestions={popular}
        onPick={(item) => { set({ brandId: item.id, customBrand: "", ...(item.id !== draft.brandId ? { modelId: null, customModel: "" } : {}) }); }}
        onCustom={(name) => set({ brandId: null, customBrand: name, modelId: null, customModel: "" })} />
      <SearchSheet open={sheet === "model"} onOpenChange={(open) => setSheet(open ? "model" : null)} title={`Modelo${brand ? ` de ${brand.name}` : ""}`} noun="modelo"
        items={brandModels} suggestions={brandModels.slice(0, 8)}
        onPick={(item) => set({ modelId: item.id, customModel: "" })}
        onCustom={(name) => set({ modelId: null, customModel: name })} />
    </div>
  );
}
