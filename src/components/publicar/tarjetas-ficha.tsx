"use client";
/* eslint-disable @next/next/no-img-element -- portada firmada del anuncio */

import { Camera, Check, Pencil, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { deleteDraftAction } from "@/app/cuenta/anuncios/actions";
import { focusRing } from "@/components/ui/styles";
import { ATTESTATIONS, COMPLETE_BADGE_SCORE, type PartCard, type PublishDraft, type ServiceCard } from "@/lib/br28-draft";
import { COBERTURAS, EQUIPO_MAX, EQUIPO_MAX_LARGO } from "@/lib/captura/contrato-br31";
import { FOTOS_POR_TARJETA, ORIGINALIDAD } from "@/lib/captura/contrato-br32";
import { DOCUMENT_TYPE_LABELS } from "@/lib/listing-labels";
import { MEXICAN_STATES } from "@/lib/mexican-states";
import { ADJUNTO, enviarComprobante, prepararComprobante } from "@/lib/publicar/comprobante";
import { ACCION_TEMA, agregar, aTextoNormal, estaGritando, fechaCorta, frasesSumables, quitarRuido, temasDe, tieneRuido } from "@/lib/publicar/historia";
import { EQUIPO, EQUIPO_CATALOGO } from "@/lib/publicar/lectura-extra";
import { TARJETA_DE_CAMPO, TARJETA_DE_PASO } from "@/lib/publicar/tarjetas";
import { LEGAL_ORIGINS } from "@/lib/publish-draft-mapping";
import { forgetPublishExtras } from "@/lib/publish-local";
import { cn } from "@/lib/utils";
import { tituloDe } from "./asistente";
import { botonPrimario, botonSecundario, Campo, Chip, Encabezado, entrada, FilaSelector, Hoja, Lista, Nota, Par, Selector, SiNo, Texto } from "./piezas";
import type { Asistente } from "./tipos";

const ANIO = new Date().getFullYear();
const DUENOS = [["1", "1 · solo yo"], ["2", "2"], ["3", "3"], ["4", "4 o más"], ["nose", "No sé"]] as const;
const DESDE = Array.from({ length: 40 }, (_, i) => String(ANIO - i)).map((y) => [y, y] as const);

export function TarjetaHistoria({ ctx }: { ctx: Asistente }) {
  const { draft, set, detectados } = ctx;
  const historia = draft.story;
  const n = historia.trim().length;
  // Si la historia vino de «Cuéntanos de tu auto», no se vuelve a pedir: se afina.
  const afinar = Boolean(historia.trim()) && (Boolean(detectados.story) || ctx.leido);
  const campoLleno = (tema: string) => { const a = ACCION_TEMA[tema]; return a && "campo" in a ? Boolean(draft[a.campo].trim()) : a && "duenos" in a ? draft.knownOwners !== "unknown" : false; };
  const temas = temasDe(historia).map((t) => ({ ...t, ok: t.ok || campoLleno(t.etiqueta) }));
  const [abiertos, setAbiertos] = useState<string[]>(() => temas.filter((t) => { const a = ACCION_TEMA[t.etiqueta]; return a && "campo" in a && draft[a.campo].trim(); }).map((t) => t.etiqueta));
  const sumar = frasesSumables(historia, draft);
  const gritando = estaGritando(historia);
  const ruido = tieneRuido(historia);
  const area = useRef<HTMLTextAreaElement>(null);
  const duenos = useRef<HTMLDivElement>(null);
  const poner = (valor: string) => set({ story: valor });
  const tocar = (etiqueta: string) => {
    const accion = ACCION_TEMA[etiqueta];
    if (!accion) return;
    if ("tarjeta" in accion) { ctx.ir(accion.tarjeta); return; }
    if ("duenos" in accion) {
      duenos.current?.scrollIntoView({ block: "center", behavior: reducido() ? "auto" : "smooth" });
      const select = duenos.current?.querySelector("select");
      select?.focus();
      try { select?.showPicker?.(); } catch { /* sin gesto o sin soporte: queda enfocado */ }
      return;
    }
    if (!abiertos.includes(etiqueta)) setAbiertos([...abiertos, etiqueta]);
    setTimeout(() => document.getElementById(`h-tema-${accion.campo}`)?.focus(), 60);
  };
  const resumen = sumar.join(" ");
  const visibles = afinar ? temas.filter((t) => !t.ok || abiertos.includes(t.etiqueta)) : temas;
  return (
    <>
      <Encabezado antetitulo="Paso 5 · Historia" titulo={afinar ? "Afina tu historia" : "¿Cuál es su historia?"}>
        {afinar ? "Ya nos la contaste. Corrige lo que quieras y suma lo que falte." : "Es lo primero que se lee. Cuéntala como a un amigo."}
      </Encabezado>
      <Campo etiqueta={afinar ? "Tu historia" : "Historia"} obligatorio detectado={Boolean(detectados.story)} htmlFor="h-historia">
        <textarea ref={area} id="h-historia" value={historia} onChange={(event) => poner(event.target.value)} maxLength={5000}
          placeholder="Lo compré en 2019 en agencia…" aria-describedby="h-cuenta"
          className={cn("w-full resize-none rounded-[1.125rem] border bg-[#171512] p-4 text-[1.0625rem] leading-[1.55] text-hueso placeholder:text-tabaco focus:border-acento/70 focus:shadow-[0_0_0_3px_rgb(236_131_64/0.15)] focus:outline-none",
            afinar ? "min-h-36" : "min-h-55", detectados.story ? "border-acento/45" : "border-linea")} />
      </Campo>
      <p id="h-cuenta" className="etiqueta mt-2 text-right text-meta text-tabaco">{n < 120 ? `${n} / 120 mínimo` : `${n} caracteres ✓`}</p>

      <section aria-labelledby="h-ayuda" className="mt-3.5 rounded-[1.125rem] border border-linea bg-[#171512] p-3.5">
        <div className="mb-2.5 flex items-baseline justify-between">
          <h2 id="h-ayuda" className="font-medium">Para enriquecerla</h2>
          <span className="etiqueta text-meta text-arena">{temas.filter((t) => t.ok).length} de {temas.length} temas</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {visibles.map((tema) => tema.ok && !abiertos.includes(tema.etiqueta) ? (
            <span key={tema.etiqueta} className="inline-flex min-h-9.5 items-center rounded-full bg-exito/12 px-3 text-sm text-exito">✓ {tema.etiqueta}</span>
          ) : (
            <button key={tema.etiqueta} type="button" onClick={() => tocar(tema.etiqueta)} aria-expanded={"campo" in (ACCION_TEMA[tema.etiqueta] ?? {}) ? abiertos.includes(tema.etiqueta) : undefined}
              className={cn("min-h-9.5 rounded-full border px-3 text-sm", focusRing, abiertos.includes(tema.etiqueta) ? "border-acento/60 text-hueso" : "border-dashed border-linea-fuerte")}>
              {abiertos.includes(tema.etiqueta) ? "" : "+ "}{tema.etiqueta}{"tarjeta" in (ACCION_TEMA[tema.etiqueta] ?? {}) ? " →" : ""}
            </button>
          ))}
        </div>
        {temas.filter((t) => abiertos.includes(t.etiqueta)).map((tema) => {
          const accion = ACCION_TEMA[tema.etiqueta];
          if (!accion || !("campo" in accion)) return null;
          return (
            <div key={tema.etiqueta} className="mt-3">
              <label htmlFor={`h-tema-${accion.campo}`} className="mb-1.5 block text-sm text-arena">{tema.etiqueta}</label>
              <textarea id={`h-tema-${accion.campo}`} value={draft[accion.campo]} maxLength={2000} rows={3} placeholder={accion.placeholder}
                onChange={(event) => set({ [accion.campo]: event.target.value } as Partial<PublishDraft>)}
                className="w-full resize-none rounded-[0.875rem] border border-linea bg-tarjeta/70 p-3 text-base leading-normal text-hueso placeholder:text-tabaco focus:border-acento/70 focus:outline-none" />
            </div>
          );
        })}
        {sumar.length ? (
          <button type="button" onClick={() => poner(agregar(historia, resumen, false))}
            className={cn("mt-3 block w-full rounded-[0.875rem] border border-acento/35 bg-acento/10 px-3.5 py-3 text-left", focusRing)}>
            <span className="block font-medium text-acento">Sumar lo que ya nos contaste</span>
            <small className="mt-0.75 block text-[0.8125rem] text-arena">{resumen.slice(0, 110)}{resumen.length > 110 ? "…" : ""}</small>
          </button>
        ) : null}
        {gritando ? <Arreglo onClick={() => poner(aTextoNormal(historia))}>Está en mayúsculas: pasarla a texto normal</Arreglo> : null}
        {ruido ? <Arreglo onClick={() => poner(quitarRuido(historia))}>Quitar precio y contacto (ya salen en el anuncio)</Arreglo> : null}
        {temas.every((t) => t.ok) && !sumar.length && !gritando && !ruido ? <p className="mt-2.5 text-sm text-exito">Tu historia está muy completa.</p> : null}
      </section>

      <div className="mt-5" ref={duenos}>
        <Par>
          <Campo etiqueta="¿Cuántos dueños?" detectado={Boolean(detectados.knownOwners)} htmlFor="h-duenos">
            <Selector id="h-duenos" valor={draft.knownOwners === "unknown" ? "" : draft.knownOwners === "4+" ? "4" : draft.knownOwners} onCambio={(knownOwners) => set({ knownOwners: knownOwners || "unknown" })} opciones={DUENOS} detectado={Boolean(detectados.knownOwners)} />
          </Campo>
          <Campo etiqueta="¿Tuyo desde?" htmlFor="h-desde">
            <Selector id="h-desde" valor={draft.ownedSince.slice(0, 4)} opciones={DESDE}
              onCambio={(y) => set({ ownedSince: y ? (draft.ownedSince.startsWith(y) ? draft.ownedSince : `${y}-01`) : "" })} />
          </Campo>
        </Par>
      </div>
    </>
  );
}

const reducido = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Arreglo({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button type="button" onClick={onClick} className={cn("mt-2 block w-full border-t border-linea px-0.5 pt-3 pb-0.5 text-left text-sm", focusRing)}>
      <span aria-hidden="true" className="text-acento">✦ </span>{children}
    </button>
  );
}

function BloqueSiNo({ ctx, clave, pregunta, ejemplo }: { ctx: Asistente; clave: "issues" | "mods"; pregunta: string; ejemplo: string }) {
  const { draft, set } = ctx;
  const tiene = clave === "issues" ? draft.hasIssues : draft.hasMods;
  const items = clave === "issues" ? draft.flaws : draft.mods;
  const poner = (valor: boolean | null, lista: PartCard[]) => set(clave === "issues" ? { hasIssues: valor, flaws: lista } : { hasMods: valor, mods: lista });
  const nueva = (): PartCard => ({ id: crypto.randomUUID(), category: "other", description: "", photoId: null });
  const lista = useRef<HTMLDivElement>(null);
  const [fotosDe, setFotosDe] = useState<string | null>(null);
  const conFotos = (id: string, ids: string[]) => poner(true, items.map((x) => (x.id === id ? { ...x, photoIds: ids, photoId: ids[0] ?? null } : x)));
  const editando = items.find((x) => x.id === fotosDe) ?? null;
  return (
    <div>
      <p className="mb-1.5 flex items-baseline justify-between text-sm text-arena">{pregunta}<span className="etiqueta text-[0.625rem] tracking-[0.1em] text-acento">OBLIGATORIO</span></p>
      <SiNo etiqueta={pregunta} valor={tiene} onCambio={(si) => poner(si, si && !items.length ? [nueva()] : si ? items : [])} />
      {tiene ? (
        <div ref={lista}>
          {items.map((item, index) => (
            <div key={item.id} className="mt-2 rounded-[0.875rem] border border-linea bg-[#171512] px-3.5 py-1">
              <div className="flex items-center gap-2.5">
                <label className="sr-only" htmlFor={`${clave}-${item.id}`}>{clave === "issues" ? "Detalle" : "Modificación"} {index + 1}</label>
                <input id={`${clave}-${item.id}`} value={item.description} placeholder={ejemplo}
                  onChange={(event) => poner(true, items.map((x) => (x.id === item.id ? { ...x, description: event.target.value } : x)))}
                  className="h-11.5 min-w-0 flex-1 bg-transparent text-base placeholder:text-tabaco focus:outline-none" />
                <button type="button" aria-label="Quitar" onClick={() => { const resto = items.filter((x) => x.id !== item.id); poner(resto.length ? true : null, resto); }}
                  className={cn("grid size-9 place-items-center text-tabaco", focusRing)}><X className="size-4" aria-hidden="true" /></button>
              </div>
              <FotosDeTarjeta ctx={ctx} ids={fotosDeCard(item)} onAgregar={() => setFotosDe(item.id)} />
            </div>
          ))}
          <button type="button" onClick={() => { poner(true, [...items, nueva()]); setTimeout(() => lista.current?.querySelector<HTMLInputElement>("div:last-of-type input")?.focus(), 60); }}
            className={cn("mt-2.5 h-12.5 w-full rounded-[0.875rem] border border-dashed border-linea-fuerte text-[0.9375rem] text-arena hover:text-hueso", focusRing)}>+ Agregar otro</button>
        </div>
      ) : null}
      <HojaFotosTarjeta ctx={ctx} abierta={Boolean(editando)} titulo={clave === "issues" ? "Fotos del detalle" : "Fotos de la modificación"} toma={clave === "issues" ? "defecto" : "detalle"}
        elegidas={editando ? fotosDeCard(editando) : []} onCambio={(ids) => editando && conFotos(editando.id, ids)} onCerrar={() => setFotosDe(null)} />
    </div>
  );
}

const fotosDeCard = (card: PartCard) => card.photoIds?.length ? card.photoIds : card.photoId ? [card.photoId] : [];

/** Miniaturas de las fotos de un detalle o modificación y «Agregar fotos» (hasta 4, BR-32). */
function FotosDeTarjeta({ ctx, ids, onAgregar }: { ctx: Asistente; ids: string[]; onAgregar: () => void }) {
  const fotos = ids.map((id) => ctx.visibles.find((photo) => photo.id === id)).filter((photo) => photo?.url);
  return (
    <div className="flex items-center gap-2 pb-2.5">
      {fotos.map((photo) => <img key={photo!.id} src={photo!.url!} alt="" className="size-11 rounded-lg object-cover" />)}
      {ids.length < FOTOS_POR_TARJETA ? (
        <button type="button" onClick={onAgregar} className={cn("inline-flex min-h-11 items-center gap-1.5 text-sm text-arena underline-offset-4 hover:text-hueso hover:underline", focusRing)}>
          <Camera className="size-4" aria-hidden="true" />{ids.length ? "Cambiar fotos" : "Agregar fotos"}
        </button>
      ) : <button type="button" onClick={onAgregar} className={cn("min-h-11 text-sm text-arena", focusRing)}>Cambiar</button>}
    </div>
  );
}

/** Elige hasta 4 fotos del anuncio o sube nuevas (se etiquetan como Defecto o Detalle). */
function HojaFotosTarjeta({ ctx, abierta, titulo, toma, elegidas, onCambio, onCerrar }: {
  ctx: Asistente; abierta: boolean; titulo: string; toma: "defecto" | "detalle"; elegidas: string[]; onCambio: (ids: string[]) => void; onCerrar: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const fotos = ctx.visibles.filter((photo) => photo.url);
  const alternar = (id: string) => onCambio(elegidas.includes(id) ? elegidas.filter((x) => x !== id) : elegidas.length >= FOTOS_POR_TARJETA ? elegidas : [...elegidas, id]);
  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo={titulo}>
      <p className="mt-1 text-[0.9375rem] text-arena">Elige hasta {FOTOS_POR_TARJETA}. Llevas {elegidas.length}.</p>
      <ul className="mt-3 grid grid-cols-4 gap-2">
        {fotos.map((photo, index) => {
          const activa = elegidas.includes(photo.id);
          return (
            <li key={photo.id}>
              <button type="button" aria-pressed={activa} aria-label={`Foto ${index + 1}`} disabled={!activa && elegidas.length >= FOTOS_POR_TARJETA} onClick={() => alternar(photo.id)}
                className={cn("relative block aspect-square w-full overflow-hidden rounded-lg disabled:opacity-35", focusRing, activa && "ring-2 ring-acento")}>
                <img src={photo.url!} alt="" className="size-full object-cover" />
                {activa ? <span aria-hidden="true" className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-acento text-noche"><Check className="size-3" strokeWidth={3} /></span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <input ref={input} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden="true"
        onChange={(event) => { const lista = Array.from(event.target.files ?? []).slice(0, FOTOS_POR_TARJETA); event.target.value = ""; if (lista.length) ctx.uploads.add(lista, lista.length === 1 ? toma : undefined); }} />
      <div className="mt-4 grid gap-2">
        <button type="button" onClick={() => input.current?.click()} className={botonSecundario}>Subir fotos nuevas</button>
        <button type="button" onClick={onCerrar} className={botonPrimario}>Listo</button>
      </div>
    </Hoja>
  );
}

export function TarjetaEstado({ ctx }: { ctx: Asistente }) {
  const { draft, set, detectados } = ctx;
  return (
    <>
      <Encabezado antetitulo="Paso 6 · Estado" titulo="Sin sorpresas">Contar los detalles genera confianza. Los anuncios honestos se venden más rápido.</Encabezado>
      <BloqueSiNo ctx={ctx} clave="issues" pregunta="¿Tiene algún detalle o falla?" ejemplo="Ej. rayón en defensa, A/C no enfría" />
      <div className="h-5.5" />
      <BloqueSiNo ctx={ctx} clave="mods" pregunta="¿Tiene modificaciones?" ejemplo="Ej. escape Borla, suspensión rebajada" />
      <div className="mt-5">
        <Campo etiqueta="¿Qué tan original es?" detectado={Boolean(detectados.originality)} htmlFor="e-original">
          <Selector id="e-original" valor={draft.originality === "unknown" ? "" : draft.originality} onCambio={(originality) => set({ originality: originality || "unknown" })} opciones={ORIGINALIDAD} detectado={Boolean(detectados.originality)} />
        </Campo>
      </div>
    </>
  );
}

export function TarjetaEquipo({ ctx }: { ctx: Asistente }) {
  const { draft, set } = ctx;
  const [otro, setOtro] = useState("");
  const tiene = new Set(draft.equipment);
  const lleno = draft.equipment.length >= EQUIPO_MAX;
  const cambiar = (x: string) => set({ equipment: tiene.has(x) ? draft.equipment.filter((y) => y !== x) : lleno ? draft.equipment : [...draft.equipment, x] });
  const propios = draft.equipment.filter((x) => !EQUIPO_CATALOGO.includes(x));
  const agregarOtro = () => { const v = otro.trim().slice(0, EQUIPO_MAX_LARGO); if (!v || lleno) return; const x = v.charAt(0).toUpperCase() + v.slice(1); if (!tiene.has(x)) set({ equipment: [...draft.equipment, x] }); setOtro(""); };
  return (
    <>
      <Encabezado antetitulo="Paso 7 · Equipamiento" titulo="¿Qué trae?">Toca todo lo que tenga.{draft.equipment.length ? ` Llevas ${draft.equipment.length} de ${EQUIPO_MAX}.` : ""}</Encabezado>
      {Object.entries(EQUIPO).map(([categoria, lista]) => (
        <section key={categoria} className="mt-4.5">
          <h2 className="etiqueta mb-2 text-meta tracking-[0.1em] text-arena uppercase">{categoria}</h2>
          <div className="flex flex-wrap gap-2">{lista.map((x) => <Chip key={x} activo={tiene.has(x)} onClick={() => cambiar(x)}>{x}</Chip>)}</div>
        </section>
      ))}
      {propios.length ? (
        <section className="mt-4.5">
          <h2 className="etiqueta mb-2 text-meta tracking-[0.1em] text-arena uppercase">Agregado por ti</h2>
          <div className="flex flex-wrap gap-2">{propios.map((x) => <Chip key={x} activo onClick={() => cambiar(x)}>{x} <span aria-label="Quitar">✕</span></Chip>)}</div>
        </section>
      ) : null}
      <section className="mt-4.5">
        <label htmlFor="eq-otro" className="etiqueta mb-2 block text-meta tracking-[0.1em] text-arena uppercase">¿Algo más?</label>
        <div className="flex gap-2">
          <input id="eq-otro" value={otro} onChange={(event) => setOtro(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); agregarOtro(); } }}
            placeholder="Ej. kit de arrastre" className={cn(entrada, "flex-1")} />
          <button type="button" onClick={agregarOtro} className={cn(botonSecundario, "h-[3.375rem]")}>Agregar</button>
        </div>
      </section>
    </>
  );
}

const TIPOS = ["Servicio general", "Afinación", "Cambio de aceite", "Frenos", "Llantas", "Distribución", "Clutch", "Suspensión", "Batería", "Otro"];
const partes = (s: ServiceCard) => {
  const [tipo, ...resto] = s.description.split(" · ");
  return TIPOS.includes(tipo) ? { tipo, detalle: resto.join(" · ") } : { tipo: "", detalle: s.description };
};

export function TarjetaServicios({ ctx }: { ctx: Asistente }) {
  const { draft, set } = ctx;
  const [editando, setEditando] = useState<ServiceCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const servicios = [...draft.services].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const nuevo = (): ServiceCard => ({ id: crypto.randomUUID(), date: "", mileage: null, unit: "km", description: "", hasProof: false, proofName: null });

  /** Se guarda la fila primero (el comprobante se liga a su id) y luego se sube o se quita el archivo. */
  const guardar = async (servicio: ServiceCard, archivo: File | null): Promise<string | null> => {
    const previo = draft.services.find((item) => item.id === servicio.id);
    const con = (proofName: string | null) => {
      const card = { ...servicio, proofName };
      return previo ? draft.services.map((item) => (item.id === servicio.id ? card : item)) : [...draft.services, card];
    };
    const conservado = servicio.hasProof ? previo?.proofName ?? null : null;
    if (previo?.proofName === ADJUNTO && !servicio.hasProof) { const fallo = await enviarComprobante(servicio.id); if (fallo) return fallo; }
    set({ services: con(archivo ? ADJUNTO : conservado) });
    if (archivo) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (!await ctx.runSave()) { set({ services: con(conservado) }); return "No pudimos guardar el servicio. Revisa tu conexión."; }
      const fallo = await enviarComprobante(servicio.id, archivo);
      if (fallo) { set({ services: con(conservado) }); return fallo; }
    }
    setEditando(null);
    return null;
  };
  const quitar = async (servicio: ServiceCard) => {
    setError(null);
    if (servicio.proofName === ADJUNTO) { const fallo = await enviarComprobante(servicio.id); if (fallo) { setError(fallo); return; } }
    set({ services: draft.services.filter((item) => item.id !== servicio.id) });
  };

  return (
    <>
      <Encabezado antetitulo="Paso 8 · Servicios" titulo="Su mantenimiento">Lo que le has hecho y cuándo. Si tienes el comprobante, súbelo: solo lo ve el equipo de DRVN.</Encabezado>
      <ul aria-label="Servicios agregados">
      {servicios.map((s) => {
        const { tipo, detalle } = partes(s);
        return (
          <li key={s.id} className="mt-2 flex items-center gap-2.5 rounded-[0.875rem] border border-linea bg-[#171512] py-3 pr-1.5 pl-3.5">
            <div className="min-w-0 flex-1">
              {tipo || "Servicio"}{detalle ? ` · ${detalle}` : ""}
              <small className="block text-[0.8125rem] text-arena">{[s.date ? fechaCorta(s.date.slice(0, 7)) : "Sin fecha", s.mileage ? `${s.mileage.toLocaleString("es-MX")} ${s.unit}` : "", s.proofName && s.proofName !== ADJUNTO ? "Con comprobante" : ""].filter(Boolean).join(" · ")}
                {s.proofName === ADJUNTO ? <> · <a href={`/api/account/service-receipt/${s.id}`} target="_blank" rel="noreferrer" className={cn("underline underline-offset-2", focusRing)}>Comprobante adjunto</a></> : null}</small>
            </div>
            <button type="button" aria-label="Editar" onClick={() => setEditando(s)} className={cn("grid size-10 place-items-center text-tabaco", focusRing)}><Pencil className="size-4" aria-hidden="true" /></button>
            <button type="button" aria-label="Quitar" onClick={() => void quitar(s)} className={cn("grid size-10 place-items-center text-tabaco", focusRing)}><X className="size-4" aria-hidden="true" /></button>
          </li>
        );
      })}
      </ul>
      {error ? <p role="alert" className="mt-2 text-nota text-peligro">{error}</p> : null}
      <button type="button" onClick={() => setEditando(nuevo())} className={cn("mt-2.5 h-12.5 w-full rounded-[0.875rem] border border-dashed border-linea-fuerte text-[0.9375rem] text-arena hover:text-hueso", focusRing)}>+ Agregar servicio</button>
      <HojaServicio servicio={editando} esNuevo={Boolean(editando && !draft.services.some((s) => s.id === editando.id))} onCerrar={() => setEditando(null)} onGuardar={guardar} />
    </>
  );
}

function HojaServicio({ servicio, esNuevo, onCerrar, onGuardar }: { servicio: ServiceCard | null; esNuevo: boolean; onCerrar: () => void; onGuardar: (s: ServiceCard, f: File | null) => Promise<string | null> }) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const [tipo, setTipo] = useState("");
  const [detalle, setDetalle] = useState("");
  const [mes, setMes] = useState("");
  const [km, setKm] = useState<number | null>(null);
  const [comprobante, setComprobante] = useState(false);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  if (servicio && servicio.id !== abierto) {
    const p = partes(servicio);
    setAbierto(servicio.id); setTipo(p.tipo); setDetalle(p.detalle); setMes(servicio.date.slice(0, 7)); setKm(servicio.mileage);
    setComprobante(servicio.hasProof); setArchivo(null); setError(null);
  }
  if (!servicio && abierto) setAbierto(null);
  const guardar = async () => {
    if (!servicio) return;
    if (!tipo && !detalle.trim()) { onCerrar(); return; }
    setGuardando(true);
    const description = [tipo, detalle.trim()].filter(Boolean).join(" · ");
    const fallo = await onGuardar({ ...servicio, description, date: mes ? `${mes}-01` : "", mileage: km, hasProof: comprobante }, comprobante ? archivo : null);
    setGuardando(false);
    setError(fallo);
  };
  return (
    <Hoja abierta={Boolean(servicio)} onCerrar={onCerrar} titulo={esNuevo ? "Nuevo servicio" : "Editar servicio"}>
      <div className="mt-3.5 grid gap-3.5">
        <Campo etiqueta="¿Qué se hizo?" htmlFor="s-tipo"><Selector id="s-tipo" valor={tipo} onCambio={setTipo} opciones={TIPOS.map((t) => [t, t] as const)} /></Campo>
        <Campo etiqueta="Detalle" htmlFor="s-detalle"><Texto id="s-detalle" valor={detalle} onCambio={setDetalle} placeholder="Opcional" /></Campo>
        <Par>
          <Campo etiqueta="¿Cuándo?" htmlFor="s-mes"><input id="s-mes" type="month" value={mes} max={new Date().toISOString().slice(0, 7)} onChange={(event) => setMes(event.target.value)} className={entrada} /></Campo>
          <Campo etiqueta="¿A qué km?" htmlFor="s-km">
            <input id="s-km" inputMode="numeric" value={km === null ? "" : km.toLocaleString("es-MX")} onChange={(event) => { const d = event.target.value.replace(/\D/g, "").slice(0, 9); setKm(d ? Number(d) : null); }} className={entrada} />
          </Campo>
        </Par>
        <div>
          <p className="mb-1.5 text-sm text-arena">¿Tienes comprobante?</p>
          <SiNo etiqueta="¿Tienes comprobante?" valor={comprobante} si="Sí, lo subo" onCambio={(si) => { setComprobante(si); if (si && !servicio?.proofName) input.current?.click(); }} />
          <input ref={input} type="file" accept="application/pdf,image/*" className="sr-only" tabIndex={-1} aria-hidden="true"
            onChange={async (event) => { const f = event.target.files?.[0]; event.target.value = ""; if (!f) return; const listo = await prepararComprobante(f); if (typeof listo === "string") setError(listo); else { setArchivo(listo); setError(null); } }} />
          {comprobante ? (
            <button type="button" onClick={() => input.current?.click()} className={cn("mt-2 flex min-h-11 items-center gap-2 text-nota text-arena underline underline-offset-4", focusRing)}>
              {archivo || servicio?.proofName ? <Check className="size-4 text-exito" aria-hidden="true" /> : null}{archivo?.name ?? (servicio?.proofName ? "Comprobante adjunto · cambiar" : "Elegir archivo")}
            </button>
          ) : null}
        </div>
        {error ? <p role="alert" className="text-nota text-peligro">{error}</p> : null}
      </div>
      <div className="mt-4 grid"><button type="button" disabled={guardando} onClick={() => void guardar()} className={botonPrimario}>{guardando ? "Guardando…" : "Guardar"}</button></div>
    </Hoja>
  );
}

const SI_NO_NA = [["yes", "Al corriente"], ["no", "Con adeudo"], ["not_applicable", "No aplica"]] as const;
const VERIF = [["yes", "Vigente"], ["no", "No vigente"], ["not_applicable", "No aplica"]] as const;
const TARJETA = [["yes", "La tengo"], ["no", "No la tengo"]] as const;
const SEGURO = [["yes", "Vigente"], ["no", "Sin seguro"]] as const;
const etiquetaDe = (opciones: readonly (readonly [string, string])[], valor: string) => opciones.find(([v]) => v === valor)?.[1] ?? valor;

const LLAVES = [["1", "1"], ["2", "2"], ["3+", "3 o más"]] as const;

export function TarjetaPapeles({ ctx }: { ctx: Asistente }) {
  const { draft, set, detectados } = ctx;
  const facturas = Object.entries(DOCUMENT_TYPE_LABELS);
  const placas = [["sin-placas", "Sin placas"] as const, ...MEXICAN_STATES.map((s) => [s, s] as const)];
  const filas: [string, string, string, readonly (readonly [string, string])[], (v: string) => void, boolean][] = [
    ["p-factura", "Factura", draft.documentType, facturas, (documentType) => set({ documentType }), Boolean(detectados.documentType)],
    ["p-origen", "Origen", draft.origin, LEGAL_ORIGINS, (origin) => set({ origin }), Boolean(detectados.origin)],
    ["p-placas", "Placas de", draft.plates, placas, (plates) => set({ plates }), Boolean(detectados.plates)],
    ["p-tenencias", "Tenencias", draft.taxes === "unknown" ? "" : draft.taxes, SI_NO_NA, (taxes) => set({ taxes }), Boolean(detectados.taxes)],
    ["p-verif", "Verificación", draft.verification, VERIF, (verification) => set({ verification }), false],
    ["p-tarjeta", "Tarjeta de circulación", draft.circulationCard, TARJETA, (circulationCard) => set({ circulationCard }), false],
    ["p-llaves", "Llaves", draft.keys, LLAVES, (keys) => set({ keys }), false],
    ["p-seguro", "Seguro", draft.insurance, SEGURO, (insurance) => set(insurance === "yes" ? { insurance } : { insurance, insuranceCoverage: "" }), false],
  ];
  return (
    <>
      <Encabezado antetitulo="Paso 9 · Papeles" titulo="Sus documentos">Nada se publica tal cual: solo mostramos si está en regla.</Encabezado>
      <Lista>
        {filas.map(([id, etiqueta, valor, opciones, onCambio, detectado]) => (
          <FilaSelector key={id} id={id} etiqueta={etiqueta} valor={valor} mostrar={etiquetaDe(opciones, valor)} opciones={opciones} onCambio={onCambio} detectado={detectado} />
        ))}
        {draft.insurance === "yes" ? (
          <FilaSelector id="p-cobertura" etiqueta="Cobertura" valor={draft.insuranceCoverage} mostrar={etiquetaDe(COBERTURAS, draft.insuranceCoverage)} opciones={COBERTURAS}
            onCambio={(insuranceCoverage) => set({ insuranceCoverage })} />
        ) : null}
      </Lista>
      <Campo etiqueta="Número de serie (NIV)" htmlFor="p-niv" className="mt-4">
        <Texto id="p-niv" valor={draft.vin} onCambio={(vin) => set({ vin: vin.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 17) })} placeholder="17 caracteres" autoComplete="off" />
      </Campo>
      <p className="ayuda mt-1.5">{draft.vin && draft.vin.length !== 17 ? `Tiene ${draft.vin.length} de 17 caracteres.` : "En el anuncio solo se ven los últimos 6."}</p>
    </>
  );
}

export function TarjetaRevisar({ ctx }: { ctx: Asistente }) {
  const { draft, set, visibles, evaluation, data } = ctx;
  const portada = visibles.find((photo) => photo.isCover && photo.url) ?? visibles.find((photo) => photo.url);
  const titulo = tituloDe(ctx);
  const datos = [draft.mileage !== null ? `${draft.mileage.toLocaleString("es-MX")} ${draft.mileageUnit === "mi" ? "millas" : "km"}` : "", draft.transmission, draft.city, draft.stateRegion].filter(Boolean);
  const faltan = evaluation.issues.filter((item) => item.key !== "attestations");
  const declaraciones = evaluation.issues.some((item) => item.key === "attestations");
  const listo = evaluation.canSubmit;
  const score = evaluation.completeness.score;
  const sugerencia = evaluation.suggestions[0];
  return (
    <>
      <Encabezado antetitulo="Último paso" titulo={listo ? "Listo para enviar" : "Casi listo"}>
        {listo ? "Así se verá tu anuncio. El equipo de DRVN lo revisa antes de publicarlo." : "Te faltan algunos datos obligatorios. Tócalos para completarlos."}
      </Encabezado>
      {data.reviewNote ? (
        <section role="note" aria-labelledby="r-nota" className="mb-4 rounded-[1.125rem] border border-acento/45 bg-[#1b1916] p-4">
          <h3 id="r-nota" className="text-[0.9375rem] font-medium text-acento">El equipo pidió cambios</h3>
          <p className="mt-1.5 text-[0.9375rem] whitespace-pre-line text-hueso">{data.reviewNote}</p>
        </section>
      ) : null}
      <article className="overflow-hidden rounded-[1.25rem] border border-linea bg-[#171512]">
        <div className="relative aspect-[16/10] bg-tarjeta">
          {portada?.url ? <img src={portada.url} alt="" className="size-full object-cover" /> : null}
          {portada ? <span className="etiqueta absolute top-3 left-3 flex items-center gap-1.25 rounded-[0.3125rem] bg-noche/72 px-1.75 py-0.75 text-[0.625rem] tracking-[0.08em]"><i className="size-1.5 rounded-full bg-acento" />PORTADA</span> : null}
        </div>
        <div className="p-4">
          <h2 className="text-2xl font-normal tracking-[-0.02em]">{titulo || "Tu auto"}</h2>
          <p className="etiqueta mt-1 text-lg">{draft.priceMxn ? `$${draft.priceMxn.toLocaleString("es-MX")} MXN` : "Sin precio"}</p>
          {datos.length ? <div className="mt-3 flex flex-wrap gap-1.5">{datos.map((x) => <span key={x} className="etiqueta rounded-md bg-tarjeta px-2.25 py-1.25 text-meta text-arena">{x}</span>)}</div> : null}
          {draft.story ? <p className="mt-3 line-clamp-4 text-[0.9375rem] whitespace-pre-line text-arena">{draft.story}</p> : null}
        </div>
      </article>

      {faltan.length ? (
        <section aria-labelledby="faltan-titulo" className="mt-4.5">
          <h2 id="faltan-titulo" className="sr-only">Falta para enviar</h2>
          {faltan.map((item) => (
            <button key={item.key} type="button" onClick={() => ctx.ir(TARJETA_DE_CAMPO[item.field] ?? TARJETA_DE_PASO[item.step])}
              className={cn("flex w-full items-center gap-2.5 border-b border-linea px-0.5 py-3.5 text-left text-[0.9375rem]", focusRing)}>
              <i aria-hidden="true" className="size-2 shrink-0 rounded-full bg-acento" />
              <span className="flex-1">{item.message}</span>
              <b className="etiqueta text-meta font-normal text-arena">Completar</b>
            </button>
          ))}
        </section>
      ) : null}

      {/* El puntaje es para destacar, no un requisito: el envío solo pide los mínimos de arriba. */}
      <section aria-labelledby="r-destacar" className="mt-4.5 rounded-[1.125rem] border border-linea bg-[#171512] p-4">
        <h3 id="r-destacar" className="etiqueta flex justify-between text-meta text-arena"><span>Para destacar</span><span className="text-hueso">{score} / 100</span></h3>
        <p className="mt-2 text-[0.9375rem] text-hueso">
          {score >= COMPLETE_BADGE_SCORE
            ? "Tu anuncio sale con Ficha completa y arriba en las búsquedas."
            : `${listo ? "Ya puedes enviarlo. " : ""}Con ${COMPLETE_BADGE_SCORE - score} ${COMPLETE_BADGE_SCORE - score === 1 ? "punto" : "puntos"} más llega a Ficha completa y sale arriba en las búsquedas.`}
        </p>
        {sugerencia && score < COMPLETE_BADGE_SCORE ? <p className="mt-1.5 text-nota text-arena">Lo que más suma: {sugerencia.label}. Es opcional.</p> : null}
      </section>

      <fieldset className="mt-6">
        <legend className="mb-2 text-sm text-arena">Antes de enviar{declaraciones ? <span className="etiqueta ml-2 text-[0.625rem] tracking-[0.1em] text-acento">OBLIGATORIO</span> : null}</legend>
        <div className="grid gap-2">
          {ATTESTATIONS.map(([key, texto]) => (
            <label key={key} className="flex cursor-pointer items-start gap-3 rounded-[0.875rem] border border-linea bg-[#171512] px-3.5 py-3 text-[0.9375rem]">
              <input type="checkbox" checked={draft.attestations[key]} onChange={(event) => set({ attestations: { ...draft.attestations, [key]: event.target.checked } })}
                className="mt-0.5 size-5 shrink-0 accent-[var(--color-acento)]" />
              {texto}
            </label>
          ))}
        </div>
      </fieldset>
      {ctx.errorEnvio ? <p role="alert" className="mt-3 text-nota text-peligro">{ctx.errorEnvio}</p> : null}
      <p className="mt-5 text-center">
        <Link href={`/cuenta/anuncios/${data.listingId}/vista-previa`} onClick={() => void ctx.runSave()} className={cn("inline-flex min-h-11 items-center text-nota text-arena underline underline-offset-4", focusRing)}>Ver vista previa completa</Link>
      </p>
      {data.canDelete ? <EliminarBorrador listingId={data.listingId} /> : null}
    </>
  );
}

/** Borra el borrador y sus fotos; pide escribir ELIMINAR, como antes del asistente v2. */
function EliminarBorrador({ listingId }: { listingId: string }) {
  const [abierta, setAbierta] = useState(false);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const [pendiente, startTransition] = useTransition();
  const cerrar = () => { setAbierta(false); setTexto(""); setError(""); };
  const eliminar = () => startTransition(async () => {
    const form = new FormData();
    form.set("confirm_delete", "yes");
    forgetPublishExtras(listingId);
    const result = await deleteDraftAction(listingId, { status: "idle" }, form);
    if (result?.status === "error") setError(result.message ?? "No pudimos eliminarlo.");
  });
  return (
    <>
      <p className="text-center">
        <button type="button" onClick={() => setAbierta(true)} className={cn("inline-flex min-h-11 items-center text-nota text-peligro underline underline-offset-4", focusRing)}>Eliminar borrador</button>
      </p>
      <Hoja abierta={abierta} onCerrar={cerrar} titulo="Eliminar borrador">
        <p className="text-nota text-arena">Se borran los datos y todas las fotos. No se puede deshacer.</p>
        <label className="mt-4 block text-nota text-hueso" htmlFor="confirmar-eliminar">Escribe <span className="etiqueta text-peligro">ELIMINAR</span> para confirmar.</label>
        <input id="confirmar-eliminar" value={texto} onChange={(event) => setTexto(event.target.value)} autoComplete="off" autoCapitalize="characters" enterKeyHint="done" className={cn(entrada, "mt-2")} />
        {error ? <p role="alert" className="mt-3 text-nota text-peligro">{error}</p> : null}
        <button type="button" disabled={texto.trim() !== "ELIMINAR" || pendiente} onClick={eliminar}
          className={cn(botonPrimario, "mt-4 w-full bg-peligro text-noche hover:bg-peligro/90 disabled:bg-peligro/30")}>{pendiente ? "Eliminando…" : "Eliminar borrador"}</button>
      </Hoja>
    </>
  );
}
