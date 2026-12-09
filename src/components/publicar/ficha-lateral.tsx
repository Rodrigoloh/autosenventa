"use client";
/* eslint-disable @next/next/no-img-element -- portada firmada del anuncio */

import { Camera, ChevronRight } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import { TARJETA_DE_CAMPO, TARJETA_DE_PASO } from "@/lib/publicar/tarjetas";
import { cn } from "@/lib/utils";
import { tituloDe } from "./asistente";
import type { Asistente } from "./tipos";

/**
 * «Tu ficha» en escritorio (≥1024 px): fija a la derecha de la tarjeta. Portada, título, precio y datos; el puntaje con
 * su desglose; lo obligatorio que falta y lo que suma puntos, cada uno con acceso directo a su tarjeta.
 */
export function FichaLateral({ ctx }: { ctx: Asistente }) {
  const { draft, visibles, evaluation } = ctx;
  const portada = visibles.find((photo) => photo.isCover && photo.url) ?? visibles.find((photo) => photo.url);
  const titulo = tituloDe(ctx);
  const score = evaluation.completeness.score;
  const datos = [
    draft.mileage !== null ? `${draft.mileage.toLocaleString("es-MX")} ${draft.mileageUnit === "mi" ? "millas" : "km"}` : "",
    draft.transmission, [draft.city, draft.stateRegion].filter(Boolean).join(", "), visibles.length ? `${visibles.length} ${visibles.length === 1 ? "foto" : "fotos"}` : "",
  ].filter(Boolean);
  const faltan = evaluation.issues.filter((item) => item.key !== "attestations");
  const suman = evaluation.suggestions.slice(0, 6);
  const desglose = evaluation.completeness.breakdown.filter((item) => item.points > 0);
  const ir = (field: string, step: number) => ctx.ir(TARJETA_DE_CAMPO[field] ?? TARJETA_DE_PASO[step as keyof typeof TARJETA_DE_PASO] ?? "revisar");

  return (
    <aside aria-labelledby="ficha-titulo" className="overflow-hidden rounded-[1.5rem] border border-linea bg-[#171512]">
      <h2 id="ficha-titulo" className="sr-only">Tu ficha</h2>
      <div className="relative aspect-[16/10] bg-tarjeta">
        {portada?.url ? <img src={portada.url} alt="" className="size-full object-cover" /> : (
          <button type="button" onClick={() => ctx.ir("fotos")} className={cn("grid size-full place-items-center content-center gap-2 text-arena", focusRing)}>
            <Camera className="size-8" aria-hidden="true" />Agrega la portada
          </button>
        )}
        <span className="etiqueta absolute top-3 left-3 rounded-[0.3125rem] bg-noche/80 px-2 py-1 text-[0.6875rem] tracking-[0.08em] text-hueso">TU FICHA</span>
      </div>
      <div className="p-5">
        <p className="text-2xl tracking-[-0.02em] text-hueso">{titulo || "Tu auto"}</p>
        <p className="etiqueta mt-1 text-lg text-hueso">{draft.priceMxn ? `$${draft.priceMxn.toLocaleString("es-MX")} MXN` : "Sin precio"}</p>
        {datos.length ? <div className="mt-3 flex flex-wrap gap-1.5">{datos.map((x) => <span key={x} className="etiqueta rounded-md bg-tarjeta px-2.25 py-1.25 text-meta text-arena">{x}</span>)}</div> : null}

        <section aria-labelledby="ficha-puntaje" className="mt-5 border-t border-linea pt-4">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="relative grid size-14 shrink-0 place-items-center rounded-full"
              style={{ background: `conic-gradient(var(--color-acento) ${score * 3.6}deg, rgb(236 230 218 / 0.12) 0)` }}>
              <span className="absolute inset-1.5 rounded-full bg-[#171512]" />
              <span className="etiqueta relative text-base font-medium text-hueso">{score}</span>
            </span>
            <div>
              <h3 id="ficha-puntaje" className="font-medium text-hueso">Ficha al {score} %</h3>
              <p className="text-nota text-arena">{faltan.length ? `Faltan ${faltan.length} obligatorios para enviar.` : "Lista para enviar."}</p>
            </div>
          </div>
          <details className="group mt-3">
            <summary className={cn("cursor-pointer list-none text-nota text-arena underline-offset-4 hover:text-hueso hover:underline", focusRing)}>Ver desglose</summary>
            <ul className="mt-2 grid gap-1.5">
              {desglose.map((item) => (
                <li key={item.key} className="grid grid-cols-[1fr_auto] items-center gap-x-3 text-nota">
                  <span className="text-hueso">{item.label}</span>
                  <span className="etiqueta text-arena">{item.earned}/{item.points}</span>
                  <span aria-hidden="true" className="col-span-2 h-1 overflow-hidden rounded-full bg-hueso/10"><i className="block h-full bg-acento" style={{ width: `${(item.earned / item.points) * 100}%` }} /></span>
                </li>
              ))}
            </ul>
          </details>
        </section>

        {faltan.length ? (
          <section aria-labelledby="ficha-faltan" className="mt-4">
            <h3 id="ficha-faltan" className="etiqueta mb-1 text-meta tracking-[0.1em] text-arena uppercase">Falta para enviar</h3>
            <ul>{faltan.map((item) => <Pendiente key={item.key} onClick={() => ir(item.field, item.step)} punto="bg-acento">{item.message}</Pendiente>)}</ul>
          </section>
        ) : null}
        {suman.length ? (
          <section aria-labelledby="ficha-suman" className="mt-4">
            <h3 id="ficha-suman" className="etiqueta mb-1 text-meta tracking-[0.1em] text-arena uppercase">Suma puntos</h3>
            <ul>{suman.map((item) => <Pendiente key={item.key} onClick={() => ir(item.field, item.step)} punto="bg-hueso/40">{item.label}</Pendiente>)}</ul>
          </section>
        ) : null}
      </div>
    </aside>
  );
}

function Pendiente({ onClick, punto, children }: { onClick: () => void; punto: string; children: string }) {
  return (
    <li>
      <button type="button" onClick={onClick} className={cn("flex w-full items-center gap-2.5 border-b border-linea px-0.5 py-2.5 text-left text-[0.9375rem] text-hueso hover:text-acento", focusRing)}>
        <i aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", punto)} />
        <span className="flex-1">{children}</span>
        <ChevronRight className="size-4 text-arena" aria-hidden="true" />
      </button>
    </li>
  );
}
