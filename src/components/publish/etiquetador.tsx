"use client";

import { ChevronLeft, ChevronRight, Star, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { focusRing } from "@/components/ui/styles";
import { AVISO_TEXTO, type AvisoCalidad } from "@/lib/captura/calidad";
import { siguienteSinToma, TOMA_LABEL, TOMAS, type Toma } from "@/lib/captura/tomas";
import { cn } from "@/lib/utils";

export type FotoEtiquetable = { id: string; url: string | null; toma: Toma | null; isCover: boolean; avisos: AvisoCalidad[] };

/**
 * Etiquetador de un toque: foto grande y chips de toma. Al tocar un chip la foto queda etiquetada y pasa sola
 * a la siguiente sin toma (o a la siguiente, si ya todas tienen). Portada ahí mismo. ← y → para moverse, Esc cierra.
 */
export function Etiquetador({ fotos, inicio, onToma, onPortada, onQuitar, onMover, onCerrar }: {
  fotos: FotoEtiquetable[];
  /** Foto con la que abre; null = cerrado. */
  inicio: string | null;
  onToma: (id: string, toma: Toma) => void;
  onPortada: (id: string) => void;
  onQuitar: (id: string) => void;
  onMover: (id: string, hacia: -1 | 1) => void;
  onCerrar: () => void;
}) {
  const [actual, setActual] = useState<string | null>(inicio);
  const [confirmar, setConfirmar] = useState(false);
  const [abiertoCon, setAbiertoCon] = useState(inicio);
  if (inicio !== abiertoCon) { setAbiertoCon(inicio); setActual(inicio); setConfirmar(false); }
  const panel = useRef<HTMLDivElement>(null);

  const index = fotos.findIndex((foto) => foto.id === actual);
  const foto = index >= 0 ? fotos[index] : null;
  const ir = (delta: number) => {
    if (!fotos.length || index < 0) return;
    setConfirmar(false);
    setActual(fotos[(index + delta + fotos.length) % fotos.length].id);
  };

  useEffect(() => {
    if (!inicio) return;
    panel.current?.focus();
    const tecla = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCerrar();
      else if (event.key === "ArrowRight") ir(1);
      else if (event.key === "ArrowLeft") ir(-1);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  if (!inicio || !foto) return null;

  const elegir = (toma: Toma) => {
    onToma(foto.id, toma);
    const etiquetadas = fotos.map((f) => (f.id === foto.id ? { ...f, toma } : f));
    const siguiente = siguienteSinToma(etiquetadas, foto.id);
    if (siguiente) setActual(siguiente);
    else if (index < fotos.length - 1) setActual(fotos[index + 1].id);
    else onCerrar();
  };
  const sinToma = fotos.filter((f) => !f.toma).length;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Etiquetar fotos" ref={panel} tabIndex={-1}
      className="cromo-privado fixed inset-0 z-[60] flex flex-col bg-noche text-hueso outline-none md:items-center md:justify-center md:bg-noche/90 md:p-8">
      <div className="flex min-h-0 w-full flex-1 flex-col md:max-w-3xl md:flex-none md:rounded-[1.25rem] md:bg-carbon">
        <div className="flex items-center justify-between gap-3 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 md:pt-4">
          <p aria-live="polite">
            <span className="etiqueta block text-meta text-tabaco">Foto {index + 1} de {fotos.length}</span>
            <span className="text-guia">{sinToma ? `${sinToma} sin toma` : "Todas tienen toma"}</span>
          </p>
          <button type="button" onClick={onCerrar} aria-label="Cerrar etiquetador" className={cn("grid size-11 place-items-center rounded-full", focusRing)}>
            <X className="size-6" aria-hidden="true" />
          </button>
        </div>

        <div className="relative min-h-0 flex-1 bg-black md:aspect-[4/3] md:flex-none">
          {foto.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto.url} alt={`Foto ${index + 1}${foto.toma ? `, ${TOMA_LABEL[foto.toma]}` : ""}`} className="size-full object-contain" />
          ) : null}
          <button type="button" onClick={() => ir(-1)} aria-label="Foto anterior" className={cn("absolute top-1/2 left-2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-noche/70", focusRing)}>
            <ChevronLeft className="size-6" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => ir(1)} aria-label="Foto siguiente" className={cn("absolute top-1/2 right-2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-noche/70", focusRing)}>
            <ChevronRight className="size-6" aria-hidden="true" />
          </button>
          {foto.avisos.length ? (
            <p className="absolute inset-x-2 bottom-2 rounded-[0.625rem] bg-noche/80 px-3 py-2 text-nota text-acento">
              {foto.avisos.map((aviso) => AVISO_TEXTO[aviso]).join(" · ")}. Puedes dejarla o tomar otra.
            </p>
          ) : null}
        </div>

        <div className="space-y-4 px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
          <fieldset>
            <legend className="etiqueta text-meta text-tabaco">¿Qué toma es?</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {TOMAS.map(([toma, label]) => (
                <button key={toma} type="button" aria-pressed={foto.toma === toma} onClick={() => elegir(toma)}
                  className={cn("min-h-11 rounded-full border px-4 text-nota", focusRing,
                    foto.toma === toma ? "border-hueso bg-hueso text-noche" : "border-borde-control text-hueso hover:border-hueso")}>
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <button type="button" onClick={() => onPortada(foto.id)} disabled={foto.isCover} aria-pressed={foto.isCover}
              className={cn("inline-flex min-h-11 items-center gap-2 text-nota disabled:text-acento", focusRing)}>
              <Star className={cn("size-5", foto.isCover && "fill-current")} aria-hidden="true" />{foto.isCover ? "Es la portada" : "Usar como portada"}
            </button>
            <button type="button" onClick={() => onMover(foto.id, -1)} disabled={index === 0} className={cn("min-h-11 text-nota text-arena disabled:text-tabaco", focusRing)}>Mover antes</button>
            <button type="button" onClick={() => onMover(foto.id, 1)} disabled={index === fotos.length - 1} className={cn("min-h-11 text-nota text-arena disabled:text-tabaco", focusRing)}>Mover después</button>
            {confirmar ? (
              <span className="inline-flex items-center gap-3">
                <button type="button" onClick={() => { const next = fotos[index + 1] ?? fotos[index - 1]; onQuitar(foto.id); if (next) setActual(next.id); else onCerrar(); setConfirmar(false); }}
                  className={cn("min-h-11 text-nota text-peligro underline underline-offset-4", focusRing)}>Sí, quitar foto</button>
                <button type="button" onClick={() => setConfirmar(false)} className={cn("min-h-11 text-nota text-arena", focusRing)}>Cancelar</button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirmar(true)} className={cn("min-h-11 text-nota text-peligro", focusRing)}>Quitar foto</button>
            )}
          </div>
          <p className="hidden text-meta text-tabaco md:block">← y → para cambiar de foto · Esc para cerrar</p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
