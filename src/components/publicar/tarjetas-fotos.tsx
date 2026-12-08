"use client";
/* eslint-disable @next/next/no-img-element -- fotos firmadas del anuncio y vistas previas locales */

import { Camera, Check, ChevronLeft, ChevronRight, Image as ImageIcon, Plus, Video } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode, type RefObject } from "react";
import { finalizeListingVideoAction, removeListingVideoAction } from "@/app/cuenta/anuncios/video-actions";
import { getListingVideoUrlAction } from "@/app/cuenta/anuncios/video-url-action";
import { getPublicEnv } from "@/lib/env";
import { MAX_LISTING_VIDEO_BYTES, MAX_LISTING_VIDEO_MB } from "@/lib/listing-video-limits";
import { createClient } from "@/lib/supabase/client";
import { deleteListingPhotoAction, setListingPhotoLayoutAction } from "@/app/cuenta/anuncios/photo-actions";
import type { WizardPhoto } from "@/components/publish/types";
import { PendingPhotoUploads } from "@/components/pending-photo-uploads";
import { focusRing } from "@/components/ui/styles";
import { AVISO_TEXTO, type AvisoCalidad } from "@/lib/captura/calidad";
import { GUIA_BR32, NOMBRE_BR32, TODAS_BR32, tomaBr32, TOMAS_LIBRES, TOMAS_OBLIGATORIAS, TOMAS_RECOMENDADAS_BR32, cumpleRanura, tomaDeRanura, type RanuraBr32, type TomaBr32 } from "@/lib/captura/contrato-br32";
import type { Toma } from "@/lib/captura/tomas";
import { conteoTomas } from "@/lib/br28-draft";
import { VIDEO_TYPE_LABELS } from "@/lib/listing-labels";
import { MAX_LISTING_PHOTOS } from "@/lib/listing-photo-validation";
import { readPublishExtras, writePublishExtras } from "@/lib/publish-local";
import { cn } from "@/lib/utils";
import { botonPrimario, botonSecundario, botonTexto, Chip, Encabezado, Hoja } from "./piezas";
import type { Asistente } from "./tipos";

type Etiqueta = TomaBr32;
const CLAVE = TOMAS_OBLIGATORIAS;
const LIBRES = new Set<Etiqueta>(TOMAS_LIBRES.map(([k]) => k));
const TODAS = TODAS_BR32;
const NOMBRE = NOMBRE_BR32;
const GUIA = GUIA_BR32;
const ICONO: Record<string, ReactNode> = {
  frente34: <><path d="M5 15l1.5-5h11L19 15M4 15h16v3H4zM7 18v1.5M17 18v1.5" /><circle cx="7.5" cy="15.8" r=".8" /><circle cx="16.5" cy="15.8" r=".8" /></>,
  trasera34: <><path d="M4 15l2-4h9l4 4M3 15h18v3H3z" /><path d="M14 13h4" /></>,
  lateral: <><path d="M3 15h18M4 15l2-4h7l3 4" /><circle cx="7" cy="16" r="1.8" /><circle cx="17" cy="16" r="1.8" /></>,
  asientos_del: <path d="M5 18v-6a2 2 0 012-2h2a2 2 0 012 2v6M13 18v-6a2 2 0 012-2h2a2 2 0 012 2v6M4 18h16" />,
  tablero: <><path d="M3 15a9 9 0 0118 0" /><circle cx="12" cy="14" r="3" /><path d="M12 11V9" /></>,
  motor: <path d="M5 10h12l2 3v4H5zM8 10V8h6v2M3 12v4" />,
  frente: <><path d="M6 15l1-5h10l1 5M5 15h14v3H5z" /><circle cx="8" cy="16.5" r=".8" /><circle cx="16" cy="16.5" r=".8" /><path d="M10 13h4" /></>,
  trasera: <><path d="M5 15l1.5-5h11L19 15M4 15h16v3H4z" /><path d="M8 12.5h8" /></>,
  lateral_izq: <><path d="M3 15h18M4 15l2-4h7l3 4" /><circle cx="7" cy="16" r="1.8" /><circle cx="17" cy="16" r="1.8" /><path d="M2 8l2-2M2 8l2 2M2 8h4" /></>,
  lateral_der: <><path d="M3 15h18M4 15l2-4h7l3 4" /><circle cx="7" cy="16" r="1.8" /><circle cx="17" cy="16" r="1.8" /><path d="M22 8l-2-2M22 8l-2 2M22 8h-4" /></>,
  asientos_tras: <path d="M4 18v-5a2 2 0 012-2h12a2 2 0 012 2v5M4 18h16M12 11v7" />,
  cajuela: <path d="M4 13l2-5h12l2 5M4 13h16v5H4zM8 8l1-3h6l1 3" />,
  rines: <><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2" /><path d="M12 5v5M12 14v5M5 12h5M14 12h5" /></>,
  llantas: <><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="4" /><path d="M7 7l1.5 1.5M17 7l-1.5 1.5M7 17l1.5-1.5M17 17l-1.5-1.5" /></>,
  abajo: <><path d="M4 9h16M6 9v3h12V9" /><circle cx="7" cy="14" r="1.5" /><circle cx="17" cy="14" r="1.5" /><path d="M12 15v5M10 18l2 2 2-2" /></>,
};

/** Toma de BR-32 de una foto, tal como la guarda el servidor. */
export const tomaDe = (photo: WizardPhoto): Etiqueta | null => tomaBr32(photo.shot);

/** Guarda orden, portada y tomas de la galería en una llamada (BR-30 `set_listing_photo_layout`). */
function useGaleria(ctx: Asistente) {
  const { data, setPhotos, setToast } = ctx;
  return useCallback(async (orden: WizardPhoto[], cambios: { tomas?: Record<string, Etiqueta | null>; portada?: string } = {}) => {
    const anteriores = ctx.photos;
    const tomas: Record<string, Etiqueta | null> = { ...Object.fromEntries(orden.map((photo) => [photo.id, tomaDe(photo)])), ...(cambios.tomas ?? {}) };
    const servidor = (id: string): Toma | null => tomas[id] ?? null;
    let portada = cambios.portada ?? orden.find((photo) => photo.isCover)?.id ?? null;
    // La primera Frente ¾ se vuelve portada si la portada no es una Frente ¾ (como el prototipo).
    const nuevaFrente = Object.entries(cambios.tomas ?? {}).find(([, toma]) => toma === "frente34")?.[0];
    if (!cambios.portada && nuevaFrente && !(portada && tomas[portada] === "frente34")) portada = nuevaFrente;
    portada ??= orden[0]?.id ?? null;
    if (!portada) return;
    setPhotos((current) => {
      const porId = new Map(current.map((photo) => [photo.id, photo]));
      const ordenadas = orden.map((photo) => porId.get(photo.id)).filter((photo): photo is WizardPhoto => Boolean(photo));
      return [...ordenadas.map((photo) => ({ ...photo, isCover: photo.id === portada, shot: servidor(photo.id) })), ...current.filter((photo) => photo.deletionPending)];
    });
    const result = await setListingPhotoLayoutAction({
      listingId: data.listingId,
      photos: orden.map((photo) => ({ id: photo.id, shot: servidor(photo.id) })),
      coverId: portada,
    });
    if (!result.ok) { setPhotos(anteriores); setToast(result.message); }
  }, [ctx.photos, data.listingId, setPhotos, setToast]);
}

/** Inputs ocultos: galería (varias) y cámara del teléfono. `destino` asigna la toma si se sube una sola foto. */
function useEntradas(ctx: Asistente) {
  const galeria = useRef<HTMLInputElement>(null);
  const camara = useRef<HTMLInputElement>(null);
  const destino = useRef<Etiqueta | null>(null);
  // Cupo: 20 menos las de la galería y las que van subiendo. `availablePhotoSlots` ya descuenta las de la galería:
  // restarlas otra vez dejaba el tope en 10. El servidor sigue siendo quien rechaza la 21.
  const enCurso = ctx.uploads.items.filter((item) => item.state !== "lista" && item.state !== "error").length;
  const restantes = ctx.data.availablePhotoSlots <= 0 ? 0 : Math.max(0, MAX_LISTING_PHOTOS - ctx.visibles.length - enCurso);
  const recibir = (lista: FileList | null) => {
    const todas = Array.from(lista ?? []).filter((file) => file.type.startsWith("image/") || /\.(heic|heif)$/i.test(file.name));
    if (!todas.length) return;
    const archivos = todas.slice(0, restantes);
    if (archivos.length < todas.length) ctx.setToast(`Solo caben ${restantes} fotos más; el máximo es ${MAX_LISTING_PHOTOS}.`);
    const toma = archivos.length === 1 ? destino.current : null;
    ctx.uploads.add(archivos, toma ?? undefined);
    destino.current = null;
  };
  const pedir = (tipo: "galeria" | "camara", toma?: Etiqueta) => { destino.current = toma ?? null; (tipo === "camara" ? camara : galeria).current?.click(); };
  const inputs = (
    <>
      <input ref={galeria} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => { recibir(event.target.files); event.target.value = ""; }} />
      <input ref={camara} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => { recibir(event.target.files); event.target.value = ""; }} />
    </>
  );
  return { pedir, inputs, restantes };
}

const ETAPA: Record<string, string> = { comprimiendo: "Preparando", "en-fila": "En fila", subiendo: "Subiendo", reintentando: "Reintentando", validando: "Revisando" };

export function TarjetaFotos({ ctx }: { ctx: Asistente }) {
  const { visibles, uploads } = ctx;
  const guardar = useGaleria(ctx);
  const { pedir, inputs } = useEntradas(ctx);
  const [hojaToma, setHojaToma] = useState<RanuraBr32 | null>(null);
  const [hojaFoto, setHojaFoto] = useState<string | null>(null);
  const subiendo = uploads.items.filter((item) => item.state !== "lista");
  const hay = visibles.length > 0 || subiendo.length > 0;
  const fotoCon = (ranura: RanuraBr32) => visibles.find((photo) => cumpleRanura(ranura, tomaDe(photo)));
  // Los mismos conteos que el puntaje (conteoTomas): «Obligatorias» = tomas clave; «Recomendadas» suman con 4 distintas.
  const { clave: hechas, recomendadas } = conteoTomas(visibles.map((photo) => tomaDe(photo)).filter((toma): toma is TomaBr32 => Boolean(toma)));

  const boton = ([toma, nombre, guia]: readonly [RanuraBr32, string, string]) => {
    const foto = fotoCon(toma);
    return (
      <button key={toma} type="button" onClick={() => (foto ? setHojaFoto(foto.id) : setHojaToma(toma))}
        aria-label={foto ? `${nombre}: lista. Ver foto` : `${nombre}: falta. Agregar`}
        className={cn("relative grid min-h-23 place-items-center gap-1.5 overflow-hidden rounded-[0.875rem] px-1.5 pt-3 pb-2.5 text-[0.8125rem]", focusRing,
          foto ? "border border-linea bg-tarjeta bg-cover bg-center text-hueso" : "border border-dashed border-linea-fuerte bg-[#171512] text-arena")}
        style={foto?.url ? { backgroundImage: `linear-gradient(rgb(18 17 15/.25),rgb(18 17 15/.25)),url(${foto.url})` } : undefined}>
        {foto ? (
          <>
            <span aria-hidden="true" className="absolute top-1.5 right-2 grid size-5 place-items-center rounded-full bg-exito text-noche"><Check className="size-3" strokeWidth={3} /></span>
            <span className="relative rounded-[0.3125rem] bg-noche/72 px-2 py-0.5 text-xs">{nombre}</span>
          </>
        ) : (
          <>
            <svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className="opacity-80">{ICONO[toma]}</svg>
            <span className="text-hueso">{nombre}</span>
            <small className="text-[0.6875rem] leading-tight text-arena">{guia}</small>
          </>
        )}
      </button>
    );
  };

  return (
    <>
      {inputs}
      <Encabezado antetitulo="Paso 2 · Fotos" titulo={hay ? "Tus fotos" : "Ahora, las fotos"}>
        {hay ? "Mantén presionada una foto para moverla. Tócala para cambiar su toma o hacerla portada." : "Sube todas de una vez. Después te preguntamos qué es cada una. Mínimo 6; lo ideal, 12 o más."}
      </Encabezado>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => pedir("galeria")} className={cn("grid min-h-32 place-items-center gap-2 rounded-[1.125rem] border border-hueso bg-hueso px-3.5 py-5.5 text-center text-[0.9375rem] text-noche", focusRing)}>
          <ImageIcon className="size-6.5" strokeWidth={1.6} aria-hidden="true" />Elegir fotos<small className="etiqueta text-meta opacity-60">varias a la vez</small>
        </button>
        <button type="button" onClick={() => pedir("camara")} className={cn("grid min-h-32 place-items-center gap-2 rounded-[1.125rem] border border-linea bg-[#171512] px-3.5 py-5.5 text-center text-[0.9375rem]", focusRing)}>
          <Camera className="size-6.5" strokeWidth={1.6} aria-hidden="true" />Tomar foto<small className="etiqueta text-meta opacity-60">con la cámara</small>
        </button>
      </div>
      {uploads.progreso ? (
        <div className="mt-4" role="status" aria-live="polite">
          <p className="flex justify-between text-nota text-hueso"><span>Subiendo {uploads.progreso.actual} de {uploads.progreso.total}</span><span className="text-arena">{Math.round(uploads.progreso.ratio * 100)} %</span></p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-linea"><div className="h-full rounded-full bg-acento transition-[width] duration-300" style={{ width: `${Math.round(uploads.progreso.ratio * 100)}%` }} /></div>
        </div>
      ) : null}

      {hay ? (
        <>
          <Sub titulo="Obligatorias" dato={`${hechas} de ${CLAVE.length}`} />
          <div className="grid grid-cols-3 gap-2">{CLAVE.map(boton)}</div>
          <Sub titulo="Recomendadas" dato={recomendadas >= 4 ? "suman puntos" : `${recomendadas} de 4 para sumar puntos`} chico />
          <div className="grid grid-cols-3 gap-2">{TOMAS_RECOMENDADAS_BR32.map(boton)}</div>
          <Sub titulo="Todas" dato={`${visibles.length} ${visibles.length === 1 ? "foto" : "fotos"}`} />
          <Rejilla ctx={ctx} onFoto={setHojaFoto} guardar={guardar} />
          {uploads.items.some((item) => item.state === "error") ? (
            <ul className="mt-3 space-y-1.5">
              {uploads.items.filter((item) => item.state === "error").map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 text-nota">
                  <span className="min-w-0 truncate text-peligro">{item.message ?? "No se subió"}</span>
                  <button type="button" onClick={() => uploads.retry(item.id)} className={cn("min-h-11 shrink-0 underline underline-offset-4", focusRing)}>Reintentar</button>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}

      <Videos ctx={ctx} />
      {ctx.data.pendingUploads.length ? <div className="mt-6"><PendingPhotoUploads uploads={ctx.data.pendingUploads} /></div> : null}

      <HojaToma toma={hojaToma} onCerrar={() => setHojaToma(null)} pedir={pedir}
        elegir={visibles.some((photo) => !tomaDe(photo) || tomaDe(photo) === "otra")
          ? () => { const f = visibles.find((photo) => !tomaDe(photo) || tomaDe(photo) === "otra"); setHojaToma(null); ctx.abrirEtiquetador(f?.id); }
          : undefined} />
      <HojaFoto ctx={ctx} id={hojaFoto} onCerrar={() => setHojaFoto(null)} guardar={guardar} />
    </>
  );
}

function Sub({ titulo, dato, chico }: { titulo: string; dato: string; chico?: boolean }) {
  return (
    <div className={cn("mb-2.5 flex items-baseline justify-between", chico ? "mt-4.5" : "mt-6.5")}>
      <h2 className={cn("font-normal tracking-[-0.01em]", chico ? "text-base" : "text-xl")}>{titulo}</h2>
      <span className="etiqueta text-meta text-arena">{dato}</span>
    </div>
  );
}

/** Rejilla de 3 columnas. Mantener presionada una foto (220 ms) y arrastrar la cambia de lugar. */
function Rejilla({ ctx, onFoto, guardar }: { ctx: Asistente; onFoto: (id: string) => void; guardar: ReturnType<typeof useGaleria> }) {
  const { visibles, uploads } = ctx;
  const [orden, setOrden] = useState<string[] | null>(null);
  const [arrastrando, setArrastrando] = useState<string | null>(null);
  const toque = useRef<{ id: string; x: number; y: number; timer: ReturnType<typeof setTimeout>; activo: boolean } | null>(null);
  const evitarClick = useRef(false);
  const rejilla = useRef<HTMLOListElement>(null);
  const ids = orden ?? visibles.map((photo) => photo.id);
  const porId = new Map(visibles.map((photo) => [photo.id, photo]));

  useEffect(() => {
    const el = rejilla.current;
    if (!el) return;
    // Mientras se arrastra, el dedo no desplaza la página.
    const mover = (event: TouchEvent) => { if (toque.current?.activo) event.preventDefault(); };
    el.addEventListener("touchmove", mover, { passive: false });
    return () => el.removeEventListener("touchmove", mover);
  }, []);

  const soltar = () => {
    const t = toque.current;
    toque.current = null;
    if (t) clearTimeout(t.timer);
    if (t?.activo && orden) {
      const nuevo = orden.map((id) => porId.get(id)).filter((photo): photo is WizardPhoto => Boolean(photo));
      if (nuevo.map((p) => p.id).join() !== visibles.map((p) => p.id).join()) void guardar(nuevo);
    }
    setArrastrando(null);
    setOrden(null);
  };

  return (
    <ol ref={rejilla} aria-label="Fotos del anuncio" className="grid grid-cols-3 gap-2">
      {ids.map((id, index) => {
        const photo = porId.get(id);
        if (!photo) return null;
        const toma = tomaDe(photo);
        return (
          <li key={id} data-id={id} className={cn("relative aspect-square touch-manipulation overflow-hidden rounded-xl bg-tarjeta", arrastrando === id && "opacity-30")}>
            <button type="button" aria-label={`Foto ${index + 1}${toma ? `, ${NOMBRE[toma]}` : ", sin toma"}${photo.isCover ? ", portada" : ""}. Cambiar toma o portada`}
              className={cn("block size-full", focusRing, "focus-visible:-outline-offset-2")}
              onClick={() => { if (evitarClick.current) { evitarClick.current = false; return; } onFoto(id); }}
              onContextMenu={(event) => event.preventDefault()}
              onPointerDown={(event) => {
                const t = { id, x: event.clientX, y: event.clientY, activo: false, timer: setTimeout(() => {
                  if (!toque.current) return;
                  toque.current.activo = true;
                  evitarClick.current = true;
                  setArrastrando(id);
                  setOrden(visibles.map((p) => p.id));
                  navigator.vibrate?.(8);
                }, 220) };
                toque.current = t;
                (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
              }}
              onPointerMove={(event) => {
                const t = toque.current;
                if (!t) return;
                if (!t.activo) { if (Math.hypot(event.clientX - t.x, event.clientY - t.y) > 8) { clearTimeout(t.timer); toque.current = null; } return; }
                const destino = document.elementsFromPoint(event.clientX, event.clientY).map((el) => el.closest("li[data-id]")).find(Boolean) as HTMLElement | undefined;
                const sobre = destino?.dataset.id;
                if (!sobre || sobre === t.id) return;
                setOrden((current) => {
                  const lista = [...(current ?? ids)];
                  const from = lista.indexOf(t.id), to = lista.indexOf(sobre);
                  if (from < 0 || to < 0) return current;
                  lista.splice(to, 0, lista.splice(from, 1)[0]);
                  return lista;
                });
              }}
              onPointerUp={soltar} onPointerCancel={soltar}>
              {photo.url ? <img src={photo.url} alt="" draggable={false} className="pointer-events-none size-full object-cover" /> : null}
            </button>
            {photo.isCover ? <span className="etiqueta pointer-events-none absolute top-1.5 left-1.5 flex items-center gap-1.25 rounded-[0.3125rem] bg-noche/72 px-1.75 py-0.75 text-[0.625rem] tracking-[0.08em] backdrop-blur-sm"><i className="size-1.5 rounded-full bg-acento" />PORTADA</span> : null}
            <span className={cn("etiqueta pointer-events-none absolute bottom-1.5 left-1.5 rounded-[0.3125rem] bg-noche/72 px-1.75 py-0.75 text-[0.625rem] tracking-[0.08em] uppercase backdrop-blur-sm", !toma && "text-acento")}>{toma ? NOMBRE[toma] : "¿Qué es?"}</span>
          </li>
        );
      })}
      {uploads.items.filter((item) => item.state !== "lista").map((item) => (
        <li key={item.id} className={cn("relative aspect-square overflow-hidden rounded-xl bg-tarjeta", item.state !== "error" && "foto-cargando")}>
          <img src={item.preview} alt="" className={cn("size-full object-cover", item.state === "error" ? "opacity-30" : "opacity-60")} />
          {item.state === "error" ? (
            <span className="absolute inset-0 grid place-items-center bg-noche/55 text-center text-[0.75rem] text-peligro">No se subió</span>
          ) : (
            <span className="absolute inset-x-1.5 bottom-1.5 grid gap-1">
              <span className="etiqueta text-[0.625rem] text-hueso">{ETAPA[item.state] ?? "Subiendo"}{item.state === "subiendo" ? ` ${item.progress ?? 0} %` : ""}</span>
              <span className="h-1 overflow-hidden rounded-full bg-noche/70"><span className="block h-full bg-acento transition-[width] duration-300" style={{ width: `${item.state === "validando" ? 100 : item.progress ?? 0}%` }} /></span>
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

function HojaToma({ toma, onCerrar, pedir, elegir }: { toma: RanuraBr32 | null; onCerrar: () => void; pedir: (tipo: "galeria" | "camara", toma?: Etiqueta) => void; elegir?: () => void }) {
  return (
    <Hoja abierta={Boolean(toma)} onCerrar={onCerrar} titulo={toma ? `Falta: ${NOMBRE[toma]}` : ""}>
      {toma ? <p className="mt-1 text-[0.9375rem] text-arena">{GUIA[toma]}</p> : null}
      <div className="mt-4 grid gap-2">
        <button type="button" className={botonPrimario} onClick={() => { const t = tomaDeRanura(toma!); onCerrar(); pedir("camara", t); }}>Tomar ahora</button>
        <button type="button" className={botonSecundario} onClick={() => { const t = tomaDeRanura(toma!); onCerrar(); pedir("galeria", t); }}>Elegir de la galería</button>
        {elegir ? <button type="button" className={botonTexto} onClick={elegir}>Ya la subí: elegirla de mis fotos</button> : null}
      </div>
    </Hoja>
  );
}

function HojaFoto({ ctx, id, onCerrar, guardar }: { ctx: Asistente; id: string | null; onCerrar: () => void; guardar: ReturnType<typeof useGaleria> }) {
  const { visibles, setPhotos, setToast } = ctx;
  const [confirmar, setConfirmar] = useState(false);
  const index = visibles.findIndex((photo) => photo.id === id);
  const foto = index >= 0 ? visibles[index] : null;
  const toma = foto ? tomaDe(foto) : null;
  const avisos = (foto ? (readPublishExtras(ctx.data.listingId).calidad ?? {})[foto.id] ?? [] : []) as AvisoCalidad[];
  const cerrar = () => { setConfirmar(false); onCerrar(); };
  const mover = (hacia: -1 | 1) => {
    if (!foto) return;
    const lista = [...visibles];
    const to = index + hacia;
    if (to < 0 || to >= lista.length) return;
    lista.splice(to, 0, lista.splice(index, 1)[0]);
    void guardar(lista);
  };
  const quitar = async () => {
    if (!foto) return;
    cerrar();
    setPhotos((current) => current.map((photo) => (photo.id === foto.id ? { ...photo, deletionPending: true } : photo)));
    const result = await deleteListingPhotoAction(foto.id);
    if (!result.ok) { setPhotos((current) => current.map((photo) => (photo.id === foto.id ? { ...photo, deletionPending: false } : photo))); setToast(result.message); }
    else ctx.uploads.dismiss(foto.id);
  };
  return (
    <Hoja abierta={Boolean(foto)} onCerrar={cerrar} titulo={toma ? NOMBRE[toma] : "¿Qué toma es?"}>
      {foto ? (
        <>
          <div className="relative mt-2 aspect-[16/10] overflow-hidden rounded-[1.125rem] bg-black">
            {foto.url ? <img src={foto.url} alt={`Foto ${index + 1}`} className="size-full object-contain" /> : null}
          </div>
          {avisos.length ? <p className="mt-2 text-nota text-acento">{avisos.map((aviso) => AVISO_TEXTO[aviso]).join(" · ")}. Puedes dejarla o tomar otra.</p> : null}
          <p className="mt-3.5 mb-1.5 text-sm text-arena">¿Qué toma es?</p>
          <div className="flex flex-wrap gap-2">
            {TODAS.map(([key, label]) => <Chip key={key} activo={toma === key} onClick={() => void guardar(visibles, { tomas: { [foto.id]: key } })}>{label}</Chip>)}
          </div>
          <div className="mt-4 grid gap-2">
            <button type="button" disabled={foto.isCover} onClick={() => { void guardar(visibles, { portada: foto.id }); cerrar(); }} className={foto.isCover ? botonSecundario : botonPrimario}>
              {foto.isCover ? "Es la portada" : "Usar como portada"}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={index === 0} onClick={() => mover(-1)} className={cn(botonTexto, "disabled:opacity-35")}>Mover antes</button>
              <button type="button" disabled={index === visibles.length - 1} onClick={() => mover(1)} className={cn(botonTexto, "disabled:opacity-35")}>Mover después</button>
            </div>
            {confirmar
              ? <button type="button" onClick={() => void quitar()} className={cn(botonTexto, "text-peligro")}>Sí, quitar esta foto</button>
              : <button type="button" onClick={() => setConfirmar(true)} className={cn(botonTexto, "text-peligro")}>Quitar foto</button>}
          </div>
        </>
      ) : null}
    </Hoja>
  );
}

/** «¿Qué foto es?»: una foto grande y las tomas; un toque etiqueta y pasa a la siguiente sin toma. */
export function TarjetaEtiquetar({ ctx }: { ctx: Asistente }) {
  const { visibles, etiquetando } = ctx;
  const guardar = useGaleria(ctx);
  const index = visibles.findIndex((photo) => photo.id === etiquetando);
  const foto = index >= 0 ? visibles[index] : null;
  const quedan = visibles.filter((photo) => !tomaDe(photo)).length;
  const actual = foto ? tomaDe(foto) : null;
  const elegir = (toma: Etiqueta) => {
    if (!foto) return;
    const extras = readPublishExtras(ctx.data.listingId);
    writePublishExtras(ctx.data.listingId, { captura: { tomasPorCamara: extras.captura?.tomasPorCamara ?? 0, tomasAMano: (extras.captura?.tomasAMano ?? 0) + 1 } });
    void guardar(visibles, { tomas: { [foto.id]: toma } });
    setTimeout(() => ctx.avanzarEtiquetador(foto.id), 180);
  };
  if (!foto) return <Encabezado antetitulo="Paso 2 · Fotos" titulo="¿Qué foto es?">No hay fotos por identificar.</Encabezado>;
  return (
    <>
      <Encabezado antetitulo="Paso 2 · Fotos" titulo="¿Qué foto es?">
        {quedan > 1 ? `Quedan ${quedan} por identificar.` : "Es la última."} Toca la toma y pasamos a la siguiente.
      </Encabezado>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[1.125rem] bg-black">
        {foto.url ? <img src={foto.url} alt={`Foto ${index + 1} de ${visibles.length}`} className="size-full object-contain" /> : null}
        <span className="etiqueta absolute top-2.5 right-2.5 rounded-md bg-noche/72 px-2 py-1 text-meta">{index + 1} / {visibles.length}</span>
      </div>
      {/* «Foto anterior» recorre las fotos; «Atrás» (arriba) siempre regresa a la tarjeta de Fotos. */}
      <div className="mt-2 flex justify-between">
        <button type="button" disabled={index === 0} onClick={() => ctx.setEtiquetando(visibles[index - 1].id)} className={cn("inline-flex min-h-11 items-center gap-1 text-nota text-arena hover:text-hueso disabled:opacity-35", focusRing)}>
          <ChevronLeft className="size-4" aria-hidden="true" />Foto anterior
        </button>
        <button type="button" disabled={index === visibles.length - 1} onClick={() => ctx.setEtiquetando(visibles[index + 1].id)} className={cn("inline-flex min-h-11 items-center gap-1 text-nota text-arena hover:text-hueso disabled:opacity-35", focusRing)}>
          Foto siguiente<ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Tomas">
        {TODAS.map(([key, label]) => {
          const usada = key !== actual && !LIBRES.has(key) && visibles.some((photo) => tomaDe(photo) === key);
          return <Chip key={key} activo={actual === key} apagado={usada} onClick={() => elegir(key)}>{label}</Chip>;
        })}
      </div>
    </>
  );
}

const VIDEO_MAX_SEGUNDOS = 60;
const VIDEO_TIPOS = ["video/mp4", "video/quicktime"];
const VIDEO_LIMITE = `Máximo ${VIDEO_MAX_SEGUNDOS} segundos y ${MAX_LISTING_VIDEO_MB} MB; graba en 720p si es muy pesado.`;

/** Duración de un video local, leyendo solo sus metadatos. */
function duracionDe(file: File) {
  const url = URL.createObjectURL(file);
  return new Promise<number>((resolve) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => { resolve(video.duration); URL.revokeObjectURL(url); };
    video.onerror = () => { resolve(Number.NaN); URL.revokeObjectURL(url); };
    video.src = url;
  });
}

/** Sube al bucket privado `listing-videos` con la sesión del dueño (BR-33), con progreso. */
async function subirVideo(path: string, file: File, onProgress: (ratio: number) => void) {
  const supabase = createClient();
  const { data } = await supabase.auth.getSession();
  const env = getPublicEnv();
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/listing-videos/${path.split("/").map(encodeURIComponent).join("/")}`);
    xhr.setRequestHeader("Authorization", `Bearer ${data.session?.access_token ?? ""}`);
    xhr.setRequestHeader("apikey", env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(event.loaded / event.total); };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(String(xhr.status))));
    xhr.onerror = () => reject(new Error("network"));
    xhr.send(file);
  });
}

/**
 * «Agregar video» (BR-33): grabar o elegir de la galería; un MP4 o MOV de hasta 60 s y 50 MB, validado aquí antes de
 * reservar. Sube con progreso, el servidor verifica tipo y tamaño, y suma hasta 4 puntos. Los enlaces antiguos solo se leen.
 */
function Videos({ ctx }: { ctx: Asistente }) {
  const { draft, data } = ctx;
  const router = useRouter();
  const grabar = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const [progreso, setProgreso] = useState<number | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [ocupado, start] = useTransition();
  const video = data.video;

  const recibir = async (file: File | undefined) => {
    setError("");
    if (!file) return;
    if (!VIDEO_TIPOS.includes(file.type)) { setError(`Ese archivo no es MP4 ni MOV. ${VIDEO_LIMITE}`); return; }
    if (file.size < 1 || file.size > MAX_LISTING_VIDEO_BYTES) { setError(`Pesa ${(file.size / 1_000_000).toFixed(0)} MB. ${VIDEO_LIMITE}`); return; }
    const segundos = await duracionDe(file);
    if (!Number.isFinite(segundos) || segundos <= 0) { setError("No pudimos leer la duración de ese video. Prueba con otro."); return; }
    if (segundos > VIDEO_MAX_SEGUNDOS) { setError(`Dura ${Math.round(segundos)} s. ${VIDEO_LIMITE}`); return; }
    setProgreso(0);
    try {
      const supabase = createClient();
      const reserva = await supabase.rpc("reserve_listing_video", { target_listing_id: data.listingId, target_mime: file.type }).single<{ video_id: string; object_path: string }>();
      if (reserva.error || !reserva.data) throw new Error("reserva");
      try { await subirVideo(reserva.data.object_path, file, setProgreso); }
      catch { await removeListingVideoAction(data.listingId).catch(() => undefined); throw new Error("subida"); }
      setProgreso(1);
      await finalizeListingVideoAction(reserva.data.video_id);
      router.refresh();
    } catch {
      setError("No pudimos subir el video. Revisa tu conexión e inténtalo de nuevo.");
      router.refresh();
    } finally { setProgreso(null); }
  };
  const ver = () => start(async () => { setError(""); const firmado = await getListingVideoUrlAction(data.listingId); if (firmado) setUrl(firmado); else setError("No pudimos abrir el video."); });
  const quitar = () => start(async () => {
    setError(""); setUrl(null);
    try { await removeListingVideoAction(data.listingId); } catch { setError("No pudimos quitar el video. Inténtalo de nuevo."); }
    router.refresh();
  });
  const verificar = () => start(async () => {
    setError("");
    try { await finalizeListingVideoAction(video!.id); } catch { setError("El video no pasó la verificación. Quítalo y súbelo de nuevo."); }
    router.refresh();
  });
  const entrada = (ref: RefObject<HTMLInputElement | null>, capture?: boolean) => (
    <input ref={ref} type="file" accept="video/mp4,video/quicktime,.mp4,.mov" {...(capture ? { capture: "environment" as const } : {})} className="sr-only" tabIndex={-1} aria-hidden="true"
      onChange={(event) => { void recibir(event.target.files?.[0]); event.target.value = ""; }} />
  );
  return (
    <section aria-labelledby="f-videos" className="mt-6">
      <h3 id="f-videos" className="text-sm text-arena">Video <span className="text-arena">· opcional, suma hasta 4 puntos</span></h3>
      <p className="ayuda mt-0.5">{VIDEO_LIMITE} Un arranque en frío ayuda mucho.</p>
      {draft.videos.length ? (
        <ul className="mt-2.5 grid gap-2">
          {draft.videos.map((item) => (
            <li key={item.id} className="truncate rounded-[0.875rem] border border-linea bg-[#171512] px-3.5 py-3 text-nota text-arena">{VIDEO_TYPE_LABELS[item.type] ?? "Video"} · enlace anterior</li>
          ))}
        </ul>
      ) : null}
      {progreso !== null ? (
        <div className="mt-2.5 rounded-[0.875rem] border border-linea bg-[#171512] p-3.5" role="status" aria-live="polite">
          <p className="flex justify-between text-nota text-hueso"><span>{progreso >= 1 ? "Verificando video…" : "Subiendo video"}</span><span className="text-arena">{Math.round(progreso * 100)} %</span></p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-linea"><div className="h-full rounded-full bg-acento transition-[width] duration-300" style={{ width: `${Math.round(progreso * 100)}%` }} /></div>
        </div>
      ) : video ? (
        <div className="mt-2.5 overflow-hidden rounded-[0.875rem] border border-linea bg-[#171512]">
          {url ? <video src={url} controls playsInline preload="metadata" aria-label="Video del anuncio" className="aspect-video w-full bg-noche" /> : null}
          <div className="flex items-center gap-2 py-1 pr-1 pl-3.5 text-nota">
            <span className="min-w-0 flex-1 truncate text-hueso">{video.status === "ready" ? "Video guardado" : "Video sin verificar"}</span>
            {video.status === "ready"
              ? (url ? null : <button type="button" disabled={ocupado} onClick={ver} className={cn("min-h-11 px-3 text-hueso underline underline-offset-4 disabled:opacity-50", focusRing)}>Ver</button>)
              : <button type="button" disabled={ocupado} onClick={verificar} className={cn("min-h-11 px-3 text-hueso underline underline-offset-4 disabled:opacity-50", focusRing)}>Reintentar</button>}
            <button type="button" disabled={ocupado} onClick={quitar} className={cn("min-h-11 px-3 text-peligro underline underline-offset-4 disabled:opacity-50", focusRing)}>Quitar</button>
          </div>
        </div>
      ) : (
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <button type="button" onClick={() => grabar.current?.click()} className={cn(botonSecundario, "w-full")}><Video className="size-5" aria-hidden="true" />Grabar</button>
          <button type="button" onClick={() => galeria.current?.click()} className={cn(botonSecundario, "w-full")}><Plus className="size-5" aria-hidden="true" />Elegir de galería</button>
        </div>
      )}
      {error ? <p role="alert" className="mt-2 text-nota text-peligro">{error}</p> : null}
      {entrada(grabar, true)}{entrada(galeria)}
    </section>
  );
}
