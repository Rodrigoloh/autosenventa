"use client";

import { Drawer } from "@base-ui/react/drawer";
import { X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
import { ChipDetectado, useDetectado } from "./detectado";

/** Campos de 16 px (iOS no hace zoom) y objetivos de al menos 48 px. */
export const control = cn(
  "block min-h-12 w-full rounded-[0.75rem] border border-borde-control bg-campo px-3.5 text-base text-hueso placeholder:text-tabaco",
  "focus:border-hueso focus:outline-none aria-[invalid=true]:border-peligro aria-[invalid=true]:bg-peligro-suave/40",
);

export function RequirementTag({ required }: { required?: boolean }) {
  return (
    <span className={cn("etiqueta shrink-0 text-meta", required ? "text-acento" : "text-tabaco")}>
      {required ? "Obligatorio" : "Recomendado"}
    </span>
  );
}

/**
 * Contenedor de un campo. `field` da el ancla (`#campo-<field>`) a la que llevan los enlaces del paso 7 y el
 * desplazamiento al primer error. El error es una frase que explica qué falta.
 */
export function FieldShell({ field, label, required, error, help, counter, children, as = "div", labelFor }: {
  field: string; label: string; required?: boolean; error?: string; help?: ReactNode; counter?: ReactNode;
  children: ReactNode; as?: "div" | "fieldset"; labelFor?: string;
}) {
  const Tag = as;
  const detectado = useDetectado(field);
  const heading = (
    <span className="flex items-baseline justify-between gap-3">
      <span className="flex min-w-0 items-center gap-2 text-nota font-medium text-hueso">{label}{detectado ? <ChipDetectado /> : null}</span>
      <RequirementTag required={required} />
    </span>
  );
  return (
    <Tag id={`campo-${field}`} data-campo={field} data-error={error ? "true" : undefined} data-detectado={detectado ? "true" : undefined}
      className={cn("min-w-0 scroll-mt-28 scroll-mb-40", detectado && "-mx-3 rounded-[0.875rem] border border-acento/30 px-3 py-3")}>
      {as === "fieldset" ? <legend className="mb-2 w-full">{heading}</legend> : labelFor ? <label htmlFor={labelFor} className="mb-2 block">{heading}</label> : <div className="mb-2">{heading}</div>}
      {children}
      {detectado?.fragmento ? <p className="mt-1.5 text-meta text-tabaco">Leído de «{detectado.fragmento}». Cámbialo si no es así.</p> : null}
      {(error || help || counter) ? (
        <div className="mt-1.5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {error ? <p id={`error-${field}`} className="text-nota text-peligro">{error}</p> : help ? <div id={`ayuda-${field}`} className="ayuda">{help}</div> : null}
          </div>
          {counter ? <div className="ayuda shrink-0 tabular-nums">{counter}</div> : null}
        </div>
      ) : null}
    </Tag>
  );
}

const described = (field: string, error?: string, help?: unknown) => error ? `error-${field}` : help ? `ayuda-${field}` : undefined;

export function TextField({ field, label, value, onChange, required, error, help, placeholder, maxLength, autoComplete, inputMode, enterKeyHint = "next", type = "text" }: {
  field: string; label: string; value: string; onChange: (value: string) => void; required?: boolean; error?: string; help?: ReactNode;
  placeholder?: string; maxLength?: number; autoComplete?: string; inputMode?: "text" | "url" | "numeric";
  enterKeyHint?: "next" | "done"; type?: "text" | "url" | "date" | "month";
}) {
  const id = useId();
  return (
    <FieldShell field={field} label={label} required={required} error={error} help={help} labelFor={id}>
      <input id={id} type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder}
        maxLength={maxLength} autoComplete={autoComplete} inputMode={inputMode} enterKeyHint={enterKeyHint}
        aria-invalid={error ? true : undefined} aria-describedby={described(field, error, help)} className={control} />
    </FieldShell>
  );
}

const grouped = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 0 });

/** Teclado numérico. Con `grouping`, muestra el separador de miles mientras se escribe (km y precio; el año no). */
export function NumberField({ field, label, value, onChange, required, error, help, prefix, suffix, grouping = true, maxDigits = 10, placeholder }: {
  field: string; label: string; value: number | null; onChange: (value: number | null) => void; required?: boolean; error?: string;
  help?: ReactNode; prefix?: string; suffix?: ReactNode; grouping?: boolean; maxDigits?: number; placeholder?: string;
}) {
  const id = useId();
  const shown = value === null ? "" : grouping ? grouped.format(value) : String(value);
  return (
    <FieldShell field={field} label={label} required={required} error={error} help={help} labelFor={id}>
      <div className={cn(control, "flex items-center gap-2 px-0 focus-within:border-hueso", error && "border-peligro bg-peligro-suave/40")}>
        {prefix ? <span aria-hidden="true" className="pl-3.5 text-arena">{prefix}</span> : null}
        <input id={id} value={shown} inputMode="numeric" enterKeyHint="next" autoComplete="off" placeholder={placeholder}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "").slice(0, maxDigits);
            onChange(digits ? Number(digits) : null);
          }}
          aria-invalid={error ? true : undefined} aria-describedby={described(field, error, help)}
          className={cn("min-h-12 w-full min-w-0 flex-1 bg-transparent text-base tabular-nums text-hueso outline-none placeholder:text-tabaco", !prefix && "pl-3.5", !suffix && "pr-3.5")} />
        {suffix ? <span className="shrink-0 pr-1.5">{suffix}</span> : null}
      </div>
    </FieldShell>
  );
}

export function TextArea({ field, label, value, onChange, required, error, help, min, max, rows = 5, placeholder }: {
  field: string; label: string; value: string; onChange: (value: string) => void; required?: boolean; error?: string; help?: ReactNode;
  min?: number; max?: number; rows?: number; placeholder?: string;
}) {
  const id = useId();
  const length = value.trim().length;
  const counter = min ? <span className={length >= min ? "text-exito" : undefined}>{length} / {min} mínimo</span> : max ? `${value.length} / ${max}` : null;
  return (
    <FieldShell field={field} label={label} required={required} error={error} help={help} counter={counter} labelFor={id}>
      <textarea id={id} value={value} rows={rows} maxLength={max} placeholder={placeholder} enterKeyHint="next"
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined} aria-describedby={described(field, error, help)}
        className={cn(control, "resize-y py-3 leading-relaxed")} />
    </FieldShell>
  );
}

export function SelectField({ field, label, value, onChange, options, required, error, help, placeholder = "Elige una opción" }: {
  field: string; label: string; value: string; onChange: (value: string) => void; options: ReadonlyArray<readonly [string, string]>;
  required?: boolean; error?: string; help?: ReactNode; placeholder?: string;
}) {
  const id = useId();
  return (
    <FieldShell field={field} label={label} required={required} error={error} help={help} labelFor={id}>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={error ? true : undefined}
        aria-describedby={described(field, error, help)} className={cn(control, "appearance-none bg-[length:1rem] bg-[right_0.875rem_center] bg-no-repeat pr-10")}
        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23b8b0a3' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}>
        <option value="">{placeholder}</option>
        {options.map(([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}
      </select>
    </FieldShell>
  );
}

/** Opciones cortas como botones (radio). Con `compact` se usan en línea, por ejemplo km / millas. */
export function Segmented<T extends string>({ label, value, onChange, options, compact, invalid, describedBy, columns }: {
  label: string; value: T | ""; onChange: (value: T) => void; options: ReadonlyArray<readonly [T, string]>;
  compact?: boolean; invalid?: boolean; describedBy?: string; columns?: number;
}) {
  return (
    <div role="radiogroup" aria-label={label} aria-invalid={invalid ? true : undefined} aria-describedby={describedBy}
      className={cn(compact ? "inline-flex rounded-full bg-hueso/8" : "grid gap-2", !compact && !columns && "grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))]")}
      style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}>
      {options.map(([optionValue, optionLabel]) => {
        const on = value === optionValue;
        return (
          <button key={optionValue} type="button" role="radio" aria-checked={on} onClick={() => onChange(optionValue)}
            className={cn(
              "text-base transition-colors", focusRing,
              compact ? "min-h-12 min-w-12 rounded-full px-3.5 text-base" : "min-h-12 rounded-[0.75rem] border px-3",
              compact ? (on ? "bg-hueso text-noche" : "text-arena") : on ? "border-hueso bg-hueso text-noche" : cn("border-borde-control bg-campo text-hueso", invalid && "border-peligro"),
            )}>
            {optionLabel}
          </button>
        );
      })}
    </div>
  );
}

export function SegmentedField<T extends string>({ field, label, value, onChange, options, required, error, help, columns }: {
  field: string; label: string; value: T | ""; onChange: (value: T) => void; options: ReadonlyArray<readonly [T, string]>;
  required?: boolean; error?: string; help?: ReactNode; columns?: number;
}) {
  return (
    <FieldShell as="fieldset" field={field} label={label} required={required} error={error} help={help}>
      <Segmented label={label} value={value} onChange={onChange} options={options} invalid={Boolean(error)} describedBy={described(field, error, help)} columns={columns} />
    </FieldShell>
  );
}

export function YesNoField({ field, label, value, onChange, required, error, help }: {
  field: string; label: string; value: boolean | null; onChange: (value: boolean) => void; required?: boolean; error?: string; help?: ReactNode;
}) {
  return (
    <SegmentedField field={field} label={label} required={required} error={error} help={help} columns={2}
      value={value === null ? "" : value ? "si" : "no"} onChange={(next) => onChange(next === "si")}
      options={[["si", "Sí"], ["no", "No"]] as const} />
  );
}

/**
 * Hoja inferior que se arrastra para cerrar (mismo componente que los filtros del catálogo). En escritorio queda
 * centrada con ancho de lectura. El pie queda fijo y respeta la zona segura.
 */
export function BottomSheet({ open, onOpenChange, title, description, children, footer }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: string; children: ReactNode; footer?: ReactNode;
}) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} swipeDirection="down">
      <Drawer.Portal>
        <Drawer.Backdrop className="fixed inset-0 z-[60] bg-black/60 transition-opacity duration-300 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none" />
        <Drawer.Viewport className="fixed inset-0 z-[60] flex items-end justify-center">
          <Drawer.Popup className="cromo-privado flex max-h-[calc(100dvh-2.5rem)] w-full max-w-xl flex-col rounded-t-[1.25rem] bg-carbon text-hueso outline-none [transform:translateY(var(--drawer-swipe-movement-y,0))] transition-transform duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-[ending-style]:[transform:translateY(100%)] data-[starting-style]:[transform:translateY(100%)] data-[swiping]:duration-0 motion-reduce:transition-none">
            <div aria-hidden="true" className="flex justify-center pt-2.5 pb-1"><span className="h-1 w-10 rounded-full bg-hueso/25" /></div>
            <div className="flex items-start justify-between gap-4 px-5 pt-1 pb-3">
              <div className="min-w-0">
                <Drawer.Title className="titulo text-titulo-xs">{title}</Drawer.Title>
                {description ? <Drawer.Description className="mt-1 text-nota text-arena">{description}</Drawer.Description> : null}
              </div>
              <Drawer.Close aria-label="Cerrar" className={cn("grid size-12 shrink-0 place-items-center rounded-full bg-hueso/10", focusRing)}>
                <X className="size-5" aria-hidden="true" />
              </Drawer.Close>
            </div>
            <Drawer.Content className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5">{children}</Drawer.Content>
            {footer ? <div className="flex gap-3 border-t border-linea px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">{footer}</div> : null}
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

export const primaryButton = cn("inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-hueso px-5 text-base font-medium text-noche hover:bg-hueso/90 disabled:bg-hueso/35", focusRing);
export const secondaryButton = cn("inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-linea-fuerte px-5 text-base text-hueso hover:border-hueso/50", focusRing);

/** Agregar elementos cortos (equipamiento) como pastillas que se quitan con un toque. */
export function ChipsField({ field, label, values, onChange, placeholder, help }: {
  field: string; label: string; values: string[]; onChange: (values: string[]) => void; placeholder: string; help?: ReactNode;
}) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const add = () => {
    const clean = draft.trim();
    if (clean && !values.some((value) => value.toLowerCase() === clean.toLowerCase())) onChange([...values, clean]);
    setDraft("");
  };
  return (
    <FieldShell field={field} label={label} help={help} labelFor={id}>
      <div className="flex gap-2">
        <input id={id} value={draft} placeholder={placeholder} enterKeyHint="done" maxLength={120} onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); add(); } }} className={control} />
        <button type="button" onClick={add} className={cn(secondaryButton, "shrink-0")}>Agregar</button>
      </div>
      {values.length ? (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label={label}>
          {values.map((value) => (
            <li key={value}>
              <button type="button" onClick={() => onChange(values.filter((item) => item !== value))} aria-label={`Quitar ${value}`}
                className={cn("inline-flex min-h-12 items-center gap-2 rounded-full border border-hueso/16 pr-3 pl-4 text-nota", focusRing)}>
                {value}<X className="size-4 text-arena" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </FieldShell>
  );
}
