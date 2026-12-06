"use client";

import { ChevronDown, Info } from "lucide-react";
import { useId, useState } from "react";
import { focusRing } from "@/components/ui/styles";
import { lecturaABorrador, type Hallazgo } from "@/lib/captura/a-br28";
import { leer } from "@/lib/captura/lector";
import { cn } from "@/lib/utils";
import { ChipDetectado } from "./detectado";
import { control, secondaryButton } from "./fields";
import type { WizardContext } from "./types";

/**
 * «Pega tu descripción»: el lector corre en el teléfono y vuelca solo en campos vacíos. El texto pegado no se guarda;
 * si el vendedor quiere conservarlo, la historia leída queda como borrador en el paso 3.
 */
export function PegaDescripcion({ ctx }: { ctx: WizardContext }) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [lectura, setLectura] = useState<{ hallazgos: Hallazgo[]; notas: string[]; llenados: number; historia: boolean } | null>(null);

  const leerTexto = () => {
    const resultado = lecturaABorrador(leer(texto), ctx.draft, { brands: ctx.brands, models: ctx.models });
    ctx.aplicarLectura(resultado);
    setLectura({
      hallazgos: resultado.hallazgos.filter((item) => item.etiqueta !== "Historia"),
      notas: resultado.notas,
      llenados: Object.keys(resultado.detectados).length,
      historia: Boolean(resultado.detectados.story),
    });
  };

  return (
    <section aria-labelledby={`${id}-titulo`} className="rounded-[1rem] bg-tarjeta">
      <button type="button" onClick={() => setAbierto((value) => !value)} aria-expanded={abierto} aria-controls={`${id}-panel`}
        className={cn("flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left", focusRing)}>
        <span>
          <span id={`${id}-titulo`} className="block text-guia text-hueso">Pega tu descripción</span>
          <span className="block text-nota text-arena">¿Ya tienes el anuncio escrito? Lo leo y lleno lo que falte.</span>
        </span>
        <ChevronDown className={cn("size-5 shrink-0 text-arena transition-transform", abierto && "rotate-180")} aria-hidden="true" />
      </button>
      {abierto ? (
        <div id={`${id}-panel`} className="space-y-4 px-4 pb-4">
          <label htmlFor={`${id}-texto`} className="sr-only">Tu descripción</label>
          <textarea id={`${id}-texto`} value={texto} onChange={(event) => setTexto(event.target.value)} rows={7} maxLength={8000}
            placeholder="Pega aquí el texto de tu anuncio: marca, año, kilómetros, precio, servicios, detalles…" className={cn(control, "min-h-40 py-3 leading-relaxed")} />
          <div className="flex items-center gap-4">
            <button type="button" onClick={leerTexto} disabled={!texto.trim()} className={cn(secondaryButton, "px-6 disabled:opacity-40")}>Leer</button>
            <p className="text-meta text-tabaco">Solo llena campos vacíos. No guardamos este texto.</p>
          </div>

          {lectura ? (
            lectura.hallazgos.length || lectura.notas.length ? (
              <div aria-live="polite" className="space-y-3 border-t border-linea pt-4">
                <h3 className="text-guia text-hueso">Lo que leí</h3>
                <p className="text-nota text-arena">
                  {lectura.llenados ? `Llené ${lectura.llenados} ${lectura.llenados === 1 ? "campo" : "campos"}; los verás con` : "No llené nada: esos campos ya tenían datos."}
                  {lectura.llenados ? <> <ChipDetectado />. Revísalos y cámbialos si algo no está bien.</> : null}
                </p>
                <ul className="divide-y divide-linea">
                  {lectura.hallazgos.map((item, index) => (
                    <li key={`${item.etiqueta}-${index}`} className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-x-3 py-2.5">
                      <span className="etiqueta text-meta text-tabaco">{item.etiqueta}</span>
                      <span className="min-w-0">
                        <span className="block text-nota text-hueso">{item.valor}{item.campo ? null : <span className="text-tabaco"> · ya lo tenías o no tiene campo</span>}</span>
                        {item.fragmento ? <span className="block truncate text-meta text-tabaco">«{item.fragmento}»</span> : null}
                      </span>
                    </li>
                  ))}
                </ul>
                {lectura.historia ? <p className="text-nota text-arena">También armé un borrador de tu historia en el paso 3. Reescríbelo con tus palabras.</p> : null}
                {lectura.notas.length ? (
                  <ul className="space-y-2">
                    {lectura.notas.map((nota) => (
                      <li key={nota} className="flex gap-2 text-nota text-hueso"><Info className="mt-0.5 size-4 shrink-0 text-acento" aria-hidden="true" />{nota}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : (
              <p aria-live="polite" className="text-nota text-arena">No encontré datos; llena la ficha abajo.</p>
            )
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
