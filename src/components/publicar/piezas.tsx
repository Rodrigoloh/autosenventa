"use client";

import { ChevronDown, ChevronRight, X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

/** Cromo V5 para publicar-v2: campos de 54 px, radio 14 px, foco naranja. */
export const entrada = cn(
  "h-[3.375rem] w-full appearance-none rounded-[0.875rem] border border-linea bg-tarjeta/70 px-3.5 text-[1.0625rem] text-hueso placeholder:text-tabaco",
  "focus:border-acento/70 focus:shadow-[0_0_0_3px_rgb(236_131_64/0.15)] focus:outline-none disabled:opacity-50",
);
export const botonPrimario = cn("inline-flex h-14 items-center justify-center gap-2 rounded-full bg-hueso px-6 text-base font-medium text-noche disabled:opacity-35", focusRing);
export const botonSecundario = cn("inline-flex h-14 items-center justify-center gap-2 rounded-full bg-tarjeta px-6 text-base text-hueso", focusRing);
export const botonTexto = cn("inline-flex h-14 items-center justify-center px-2.5 text-base text-arena hover:text-hueso", focusRing);

/** Encabezado de tarjeta: antetítulo, título grande ligero y entrada. */
export function Encabezado({ antetitulo, titulo, children }: { antetitulo: string; titulo: string; children?: ReactNode }) {
  return (
    <>
      <p className="etiqueta mt-3.5 mb-2.5 text-meta tracking-[0.12em] text-acento uppercase">{antetitulo}</p>
      <h1 className="titulo mb-3 text-[clamp(1.875rem,8.4vw,2.5rem)] leading-[1.08] font-light tracking-[-0.03em] text-balance">{titulo}</h1>
      {children ? <p className="mb-5.5 text-base text-arena">{children}</p> : null}
    </>
  );
}

/** Etiqueta de campo con «OBLIGATORIO» o, si lo llenó el texto, «de tu texto» (DETECTADO). */
export function Campo({ etiqueta, obligatorio, detectado, htmlFor, children, className }: {
  etiqueta: string; obligatorio?: boolean; detectado?: boolean; htmlFor?: string; children: ReactNode; className?: string;
}) {
  return (
    <div className={className} data-detectado={detectado || undefined}>
      <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between gap-2 text-sm text-arena">
        <span>{etiqueta}</span>
        {detectado ? <span className="etiqueta text-[0.625rem] tracking-[0.08em] whitespace-nowrap text-acento">de tu texto</span>
          : obligatorio ? <span className="etiqueta text-[0.625rem] tracking-[0.1em] text-acento">OBLIGATORIO</span> : null}
      </label>
      {children}
    </div>
  );
}

export function Texto({ id, valor, onCambio, placeholder, detectado, inputMode, list, disabled, autoComplete = "off" }: {
  id: string; valor: string; onCambio: (valor: string) => void; placeholder?: string; detectado?: boolean;
  inputMode?: "text" | "numeric" | "decimal"; list?: string; disabled?: boolean; autoComplete?: string;
}) {
  return <input id={id} value={valor} onChange={(event) => onCambio(event.target.value)} placeholder={placeholder} inputMode={inputMode} list={list}
    disabled={disabled} autoComplete={autoComplete} className={cn(entrada, detectado && "border-acento/45")} />;
}

/** Desplegable nativo estilizado: en el teléfono abre la rueda del sistema. */
export function Selector({ id, valor, onCambio, opciones, detectado, vacio = "Elegir", otra }: {
  id: string; valor: string; onCambio: (valor: string) => void; opciones: readonly (readonly [string, string])[];
  detectado?: boolean; vacio?: string; otra?: string;
}) {
  const conocida = opciones.some(([value]) => value === valor);
  return (
    <div className="relative">
      <select id={id} value={valor} onChange={(event) => onCambio(event.target.value)}
        className={cn(entrada, "pr-10", !valor && "text-tabaco", detectado && "border-acento/45")}>
        <option value="">{vacio}</option>
        {opciones.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        {valor && !conocida ? <option value={valor}>{valor}</option> : null}
        {otra ? <option value="__otra">{otra}</option> : null}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-arena" />
    </div>
  );
}

/** Número con separador de miles y una unidad (fija o que se cambia al tocarla). */
export function Numero({ id, valor, onCambio, unidad, onUnidad, detectado, placeholder = "0" }: {
  id: string; valor: number | null; onCambio: (valor: number | null) => void; unidad: string; onUnidad?: () => void; detectado?: boolean; placeholder?: string;
}) {
  return (
    <div className="relative">
      <input id={id} inputMode="numeric" value={valor === null ? "" : valor.toLocaleString("es-MX")} placeholder={placeholder}
        onChange={(event) => { const digits = event.target.value.replace(/\D/g, "").slice(0, 10); onCambio(digits ? Number(digits) : null); }}
        className={cn(entrada, "pr-16 tabular-nums", detectado && "border-acento/45")} />
      {onUnidad
        ? <button type="button" onClick={onUnidad} className={cn("etiqueta absolute top-2 right-2 h-[2.375rem] rounded-[0.625rem] bg-tarjeta px-2.5 text-meta text-hueso", focusRing)} aria-label={`Unidad: ${unidad}. Cambiar`}>{unidad}</button>
        : <span className="etiqueta absolute top-1/2 right-3.5 -translate-y-1/2 text-meta text-arena">{unidad}</span>}
    </div>
  );
}

/** Dos columnas que en pantallas muy angostas siguen siendo dos (como el prototipo). */
export function Par({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3">{children}</div>;
}

export function Chip({ activo, apagado, onClick, children }: { activo?: boolean; apagado?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={activo} onClick={onClick}
      className={cn("min-h-11 rounded-full border px-3.5 text-[0.9375rem] transition-colors motion-reduce:transition-none", focusRing,
        activo ? "border-acento bg-acento text-noche" : "border-linea bg-tarjeta/70 hover:border-linea-fuerte", apagado && !activo && "text-tabaco")}>
      {children}
    </button>
  );
}

export function SiNo({ valor, onCambio, etiqueta, si = "Sí", no = "No" }: { valor: boolean | null; onCambio: (valor: boolean) => void; etiqueta: string; si?: string; no?: string }) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className="grid grid-cols-2 gap-2">
      {([[false, no], [true, si]] as const).map(([value, label]) => (
        <button key={label} type="button" role="radio" aria-checked={valor === value} onClick={() => onCambio(value)}
          className={cn("h-[3.375rem] rounded-[0.875rem] border text-base", focusRing, valor === value ? "border-hueso bg-hueso text-noche" : "border-linea bg-tarjeta/70")}>
          {label}
        </button>
      ))}
    </div>
  );
}

/** Fila de lista tipo ajustes con un desplegable nativo invisible encima: tocar la fila abre la rueda del sistema. */
export function FilaSelector({ id, etiqueta, valor, mostrar, opciones, onCambio, detectado }: {
  id: string; etiqueta: string; valor: string; mostrar: string; opciones: readonly (readonly [string, string])[]; onCambio: (valor: string) => void; detectado?: boolean;
}) {
  return (
    <label htmlFor={id} className="relative flex min-h-[3.625rem] cursor-pointer items-center gap-3 bg-[#171512] px-4 py-3.5 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-acento">
      <span className="w-[7.4rem] shrink-0 text-sm text-arena">{etiqueta}</span>
      <span className={cn("flex-1 text-base", !valor && "text-tabaco")}>
        {detectado ? <span aria-hidden="true" className="mr-2 inline-block size-1.5 rounded-full bg-acento align-middle" /> : null}{valor ? mostrar : "Elegir"}
      </span>
      <ChevronDown aria-hidden="true" className="size-3.5 text-tabaco" />
      <select id={id} value={valor} onChange={(event) => onCambio(event.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0" aria-label={etiqueta}>
        <option value="" />
        {opciones.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
  );
}

export function FilaBoton({ etiqueta, valor, onClick }: { etiqueta: string; valor: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cn("flex min-h-[3.625rem] w-full items-center gap-3 bg-[#171512] px-4 py-3.5 text-left", focusRing, "focus-visible:-outline-offset-2")}>
      <span className="w-[7.4rem] shrink-0 text-sm text-arena">{etiqueta}</span>
      <span className="flex-1 text-base"><span aria-hidden="true" className="mr-2 inline-block size-1.5 rounded-full bg-acento align-middle" />{valor}</span>
      <ChevronRight aria-hidden="true" className="size-4 text-tabaco" />
    </button>
  );
}

export const Lista = ({ children }: { children: ReactNode }) => (
  <div className="grid gap-0.5 overflow-hidden rounded-[1.125rem] border border-linea bg-linea">{children}</div>
);

/** Hoja inferior con velo. Esc o tocar fuera la cierra; el foco entra al abrir y vuelve al cerrar. */
export function Hoja({ abierta, onCerrar, titulo, children }: { abierta: boolean; onCerrar: () => void; titulo: string; children: ReactNode }) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierta) return;
    const antes = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const tecla = (event: KeyboardEvent) => { if (event.key === "Escape") onCerrar(); };
    window.addEventListener("keydown", tecla);
    return () => { window.removeEventListener("keydown", tecla); antes?.focus?.(); };
  }, [abierta, onCerrar]);
  if (!abierta) return null;
  return createPortal(
    <div className="velo-entra fixed inset-0 z-[70] flex items-end justify-center bg-black/55" onClick={(event) => { if (event.target === event.currentTarget) onCerrar(); }}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}
        className="cromo-privado hoja-sube max-h-[88dvh] w-full max-w-[32.5rem] overflow-auto rounded-t-3xl bg-[#1b1916] px-5 pt-2.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-hueso outline-none">
        <div className="relative">
          <div aria-hidden="true" className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-linea-fuerte" />
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className={cn("absolute -top-1 -right-2 grid size-11 place-items-center rounded-full text-arena", focusRing)}><X className="size-5" aria-hidden="true" /></button>
        </div>
        <h2 id={id} className="mb-1 pr-10 text-[1.375rem] font-normal">{titulo}</h2>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Nota({ children }: { children: ReactNode }) {
  return <p className="mt-3 rounded-r-xl border-l-2 border-acento bg-[#1b1916] px-3.5 py-2.5 text-sm text-arena">{children}</p>;
}
