"use client";

import { AlertTriangle, Camera, Check, Images, RotateCw, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { deleteListingPhotoAction, setListingPhotoLayoutAction } from "@/app/cuenta/anuncios/photo-actions";
import { PendingPhotoUploads } from "@/components/pending-photo-uploads";
import { focusRing } from "@/components/ui/styles";
import { MIN_PHOTOS } from "@/lib/br28-draft";
import { AVISO_TEXTO, type AvisoCalidad } from "@/lib/captura/calidad";
import { esToma, portadaPorOmision, siguienteSinToma, siluetaDe, TOMA_LABEL, TOMAS_GUIADAS, type Toma } from "@/lib/captura/tomas";
import { MAX_LISTING_PHOTOS } from "@/lib/listing-photo-validation";
import { readPublishExtras, writePublishExtras } from "@/lib/publish-local";
import { cn } from "@/lib/utils";
import { CamaraGuiada, camaraDisponible } from "./camara-guiada";
import { Etiquetador, type FotoEtiquetable } from "./etiquetador";
import { FieldShell } from "./fields";
import type { WizardContext } from "./types";
import { usePhotoUploads, type UploadItem } from "./use-photo-uploads";

const LONG_PRESS_MS = 450;
const subscribeNothing = () => () => {};
const STATE_LABEL: Record<UploadItem["state"], string> = {
  comprimiendo: "Preparando", "en-fila": "En fila", subiendo: "Subiendo", reintentando: "Reintentando", validando: "Revisando", lista: "Lista", error: "No se subió",
};

function move<T>(list: T[], from: number, to: number) {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

type Local = { tomas: Record<string, Toma>; calidad: Record<string, AvisoCalidad[]>; portadaElegida: string | null; captura: { tomasPorCamara: number; tomasAMano: number } };
const VACIO: Local = { tomas: {}, calidad: {}, portadaElegida: null, captura: { tomasPorCamara: 0, tomasAMano: 0 } };
const leerLocal = (listingId: string): Local => {
  const extras = readPublishExtras(listingId);
  return {
    tomas: Object.fromEntries(Object.entries(extras.tomas ?? {}).filter(([, toma]) => esToma(toma))) as Record<string, Toma>,
    calidad: (extras.calidad ?? {}) as Record<string, AvisoCalidad[]>,
    portadaElegida: extras.portadaElegida ?? null,
    captura: extras.captura ?? VACIO.captura,
  };
};

export function StepPhotos({ ctx }: { ctx: WizardContext }) {
  const { listingId, photos, setPhotos, errorFor } = ctx;
  const gallery = useRef<HTMLInputElement>(null);
  // Avisos de calidad, portada elegida y contadores de captura viven en este navegador. Se leen después de hidratar.
  const stored = useSyncExternalStore(subscribeNothing, () => window.localStorage.getItem(`drvn:publicar:${listingId}`) ?? "", () => null);
  const [changed, setLocal] = useState<Local | null>(null);
  const local: Local = changed ?? (stored !== null ? leerLocal(listingId) : VACIO);
  const [message, setMessage] = useState("");
  const [camara, setCamara] = useState(false);
  const [etiquetar, setEtiquetar] = useState<string | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const press = useRef<{ id: string; x: number; y: number; timer: ReturnType<typeof setTimeout>; active: boolean } | null>(null);
  const suppressClick = useRef(false);
  const before = useRef<string[]>([]);
  /** Fotos del lote de galería que llegaron sin toma: al terminar el lote se abre el etiquetador. */
  const [loteSinToma, setLoteSinToma] = useState<string[]>([]);

  const actualizar = useCallback((fn: (current: Local) => Local) => {
    setLocal((previous) => {
      const next = fn(previous ?? leerLocal(listingId));
      writePublishExtras(listingId, { tomas: next.tomas, calidad: next.calidad, portadaElegida: next.portadaElegida ?? undefined, captura: next.captura });
      return next;
    });
  }, [listingId]);

  const visible = photos.filter((photo) => !photo.deletionPending);
  const fotos: FotoEtiquetable[] = visible.map((photo) => ({
    id: photo.id, url: photo.url, isCover: photo.isCover, avisos: local.calidad[photo.id] ?? [],
    // La toma vive en `listing_media.shot`; la copia local solo cubre la espera entre subir y recargar.
    toma: esToma(photo.shot) ? photo.shot : local.tomas[photo.id] ?? null,
  }));
  const hechas = TOMAS_GUIADAS.filter(([toma]) => fotos.some((foto) => foto.toma === toma)).map(([toma]) => toma);

  /** Guarda orden, portada y tomas de toda la galería (BR-30 `set_listing_photo_layout`). */
  const guardar = useCallback(async (lista: FotoEtiquetable[], coverId: string | null, previas: typeof photos) => {
    if (!coverId || !lista.length) return;
    setPhotos((current) => {
      const byId = new Map(current.map((photo) => [photo.id, photo]));
      const ordered = lista.map((foto) => byId.get(foto.id)).filter((photo): photo is (typeof current)[number] => Boolean(photo));
      const shotDe = new Map(lista.map((foto) => [foto.id, foto.toma]));
      return [...ordered.map((photo) => ({ ...photo, isCover: photo.id === coverId, shot: shotDe.get(photo.id) ?? null })), ...current.filter((photo) => photo.deletionPending)];
    });
    const result = await setListingPhotoLayoutAction({ listingId, photos: lista.map((foto) => ({ id: foto.id, shot: foto.toma })), coverId });
    if (!result.ok) setPhotos(previas);
    setMessage(result.ok ? "Fotos guardadas." : result.message);
  }, [listingId, setPhotos]);

  const onUploaded = useCallback((mediaId: string, shot: string | undefined, avisos: AvisoCalidad[]) => {
    actualizar((current) => ({
      ...current,
      tomas: esToma(shot) ? { ...current.tomas, [mediaId]: shot } : current.tomas,
      calidad: avisos.length ? { ...current.calidad, [mediaId]: avisos } : current.calidad,
      captura: esToma(shot) ? { ...current.captura, tomasPorCamara: current.captura.tomasPorCamara + 1 } : current.captura,
    }));
    if (!esToma(shot)) setLoteSinToma((list) => [...list, mediaId]);
    ctx.onPhotoUploaded();
  }, [actualizar, ctx]);
  const uploads = usePhotoUploads({ listingId, onUploaded });
  const inFlight = uploads.items.filter((item) => item.state !== "lista" && item.state !== "error").length;
  const remaining = Math.max(0, MAX_LISTING_PHOTOS - visible.length - inFlight);

  // Las subidas terminadas se quitan de la fila cuando su foto ya llegó del servidor.
  useEffect(() => {
    const done = uploads.items.filter((item) => item.state === "lista");
    if (!done.length) return;
    const timeout = setTimeout(() => done.forEach((item) => uploads.dismiss(item.id)), 1200);
    return () => clearTimeout(timeout);
  }, [uploads]);

  // Al terminar un lote de galería con fotos sin toma, el etiquetador abre solo con la primera que llegó.
  const enLote = Boolean(uploads.progreso);
  const primeraSinToma = enLote || camara ? undefined : loteSinToma.find((id) => visible.some((photo) => photo.id === id) && !fotos.find((foto) => foto.id === id)?.toma);
  useEffect(() => {
    if (!primeraSinToma) return;
    const timeout = setTimeout(() => { setLoteSinToma([]); setEtiquetar(primeraSinToma); }, 300);
    return () => clearTimeout(timeout);
  }, [primeraSinToma]);

  const pick = (list: FileList | File[] | null) => {
    if (!list?.length) return;
    const all = Array.from(list).filter((file) => file.type.startsWith("image/") || /\.(heic|heif)$/i.test(file.name));
    const files = all.slice(0, remaining);
    if (files.length < all.length) setMessage(`Solo caben ${remaining} fotos más; el máximo es ${MAX_LISTING_PHOTOS}.`);
    uploads.add(files);
  };

  const abrirCamara = () => {
    if (!camaraDisponible()) { setMessage("Elige tus fotos de la galería."); gallery.current?.click(); return; }
    setCamara(true);
  };

  const ponerToma = (id: string, toma: Toma) => {
    const lista = fotos.map((foto) => (foto.id === id ? { ...foto, toma } : foto));
    const portada = local.portadaElegida ? visible.find((photo) => photo.isCover)?.id ?? null : portadaPorOmision(lista, null);
    actualizar((current) => ({ ...current, tomas: { ...current.tomas, [id]: toma }, captura: { ...current.captura, tomasAMano: current.captura.tomasAMano + (current.tomas[id] === toma ? 0 : 1) } }));
    void guardar(lista, portada, photos);
  };
  const ponerPortada = (id: string) => {
    actualizar((current) => ({ ...current, portadaElegida: id }));
    void guardar(fotos, id, photos);
  };
  const portadaActual = () => visible.find((photo) => photo.isCover)?.id ?? portadaPorOmision(fotos, local.portadaElegida);
  const mover = (id: string, hacia: -1 | 1) => {
    const from = fotos.findIndex((foto) => foto.id === id);
    const to = from + hacia;
    if (from < 0 || to < 0 || to >= fotos.length) return;
    void guardar(move(fotos, from, to), portadaActual(), photos);
  };
  const quitar = async (id: string) => {
    const previas = photos;
    setPhotos((list) => list.filter((photo) => photo.id !== id));
    const result = await deleteListingPhotoAction(id);
    if (!result.ok) setPhotos(previas);
    setMessage(result.ok ? "Foto quitada." : result.message);
  };

  // Mantener presionado: a los 450 ms la foto se levanta y sigue al dedo. Mover antes de tiempo es desplazarse.
  const startPress = (event: React.PointerEvent, id: string) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const target = event.currentTarget as HTMLElement;
    const pointerId = event.pointerId;
    const timer = setTimeout(() => {
      if (!press.current) return;
      press.current.active = true;
      suppressClick.current = true;
      before.current = visible.map((photo) => photo.id);
      setDragging(id);
      try { target.setPointerCapture(pointerId); } catch { /* el puntero ya se soltó */ }
      navigator.vibrate?.(12);
    }, LONG_PRESS_MS);
    press.current = { id, x: event.clientX, y: event.clientY, timer, active: false };
  };
  const movePress = (event: React.PointerEvent) => {
    const current = press.current;
    if (!current) return;
    if (!current.active) {
      if (Math.hypot(event.clientX - current.x, event.clientY - current.y) > 8) { clearTimeout(current.timer); press.current = null; }
      return;
    }
    const over = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-foto-index]");
    if (!over) return;
    const to = Number(over.dataset.fotoIndex);
    setPhotos((list) => {
      const from = list.findIndex((photo) => photo.id === current.id);
      return from < 0 || from === to ? list : move(list, from, to);
    });
  };
  const endPress = () => {
    const current = press.current;
    press.current = null;
    if (!current) return;
    clearTimeout(current.timer);
    if (current.active) {
      setDragging(null);
      if (fotos.map((foto) => foto.id).join() !== before.current.join()) {
        const previas = before.current.map((id) => photos.find((photo) => photo.id === id)!).filter(Boolean);
        void guardar(fotos, portadaActual(), previas);
      }
    }
  };
  useEffect(() => {
    if (!dragging) return;
    const block = (event: TouchEvent) => event.preventDefault();
    document.addEventListener("touchmove", block, { passive: false });
    return () => document.removeEventListener("touchmove", block);
  }, [dragging]);

  const count = visible.length;
  const sinToma = fotos.filter((foto) => !foto.toma).length;
  const avisoTexto = (avisos: AvisoCalidad[]) => avisos.map((aviso) => AVISO_TEXTO[aviso]).join(" · ");
  return (
    <div className="space-y-8">
      <PendingPhotoUploads uploads={ctx.pendingUploads} />
      <FieldShell field="photos" label="Fotos del auto" required error={errorFor("photos")}
        help={`Mínimo ${MIN_PHOTOS}; lo ideal son de 12 a 20. Sin filtros ni marcas de agua.`}
        counter={<span className={count >= MIN_PHOTOS ? "text-exito" : undefined}>{count} / {MIN_PHOTOS} mínimo</span>}>
        {/* Celular: cámara guiada y galería. */}
        <div className="grid grid-cols-2 gap-3 md:hidden">
          <button type="button" disabled={!ctx.hydrated || !remaining} onClick={abrirCamara}
            className={cn("flex min-h-28 flex-col items-center justify-center gap-2 rounded-[1rem] bg-hueso px-3 text-base text-noche disabled:opacity-40", focusRing)}>
            <Camera className="size-7" aria-hidden="true" />Tomar fotos
          </button>
          <button type="button" disabled={!ctx.hydrated || !remaining} onClick={() => gallery.current?.click()}
            className={cn("flex min-h-28 flex-col items-center justify-center gap-2 rounded-[1rem] bg-campo px-3 text-base text-hueso disabled:opacity-40", focusRing)}>
            <Images className="size-7" aria-hidden="true" />Elegir de galería
          </button>
        </div>
        {/* Escritorio: arrastrar o elegir varias. */}
        <div onDragOver={(event) => { event.preventDefault(); setArrastrando(true); }} onDragLeave={() => setArrastrando(false)}
          onDrop={(event) => { event.preventDefault(); setArrastrando(false); pick(event.dataTransfer.files); }}
          className={cn("hidden flex-col items-center justify-center gap-3 rounded-[1rem] border border-dashed px-6 py-10 text-center md:flex",
            arrastrando ? "border-acento bg-acento/8" : "border-punteado")}>
          <Upload className="size-7 text-arena" aria-hidden="true" />
          <p className="text-base text-hueso">Arrastra tus fotos aquí</p>
          <button type="button" disabled={!ctx.hydrated || !remaining} onClick={() => gallery.current?.click()}
            className={cn("min-h-11 rounded-full bg-hueso px-6 text-nota text-noche disabled:opacity-40", focusRing)}>Subir fotos</button>
          <p className="text-meta text-tabaco">JPG, PNG o WebP. Se suben de tres en tres.</p>
        </div>
        <input ref={gallery} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden="true"
          onChange={(event) => { pick(event.target.files); event.target.value = ""; }} />
      </FieldShell>

      <section aria-labelledby="guia-tomas">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="guia-tomas" className="text-guia text-hueso">Tomas clave</h2>
          <p className="etiqueta text-meta text-tabaco">{hechas.length} de {TOMAS_GUIADAS.length}</p>
        </div>
        <p className="mt-1 text-nota text-arena">Con las seis, tu galería se ve completa. Toca una foto para decir qué toma es.</p>
        <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {TOMAS_GUIADAS.map(([toma, label]) => {
            const done = hechas.includes(toma);
            return (
              <li key={toma} aria-label={`${label}${done ? ", lista" : ", pendiente"}`}
                className={cn("relative flex min-h-20 flex-col items-center justify-center gap-1 rounded-[0.875rem] px-2 py-2.5 text-center text-meta",
                  done ? "bg-exito-suave text-hueso" : "bg-tarjeta text-arena")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={siluetaDe(toma)} alt="" aria-hidden="true" className="h-7 w-10" />
                {label}
                {done ? <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-exito text-noche"><Check className="size-3.5" aria-hidden="true" /></span> : null}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="tus-fotos">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="tus-fotos" className="text-guia text-hueso">Tus fotos</h2>
          <p className="etiqueta text-meta text-tabaco">{count} de {MAX_LISTING_PHOTOS}</p>
        </div>
        <p className="mt-1 text-nota text-arena">Toca una foto para etiquetarla o hacerla portada. Mantén presionada para moverla.</p>
        {uploads.progreso ? (
          <div className="mt-3">
            <p className="text-nota text-hueso" role="status">Cargando {uploads.progreso.actual} de {uploads.progreso.total}</p>
            <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-hueso/15" aria-hidden="true">
              <span className="block h-full bg-acento transition-[width] duration-300" style={{ width: `${Math.round(((uploads.progreso.actual - 1) / uploads.progreso.total) * 100)}%` }} />
            </span>
          </div>
        ) : null}
        <p className="mt-2 min-h-5 text-nota text-arena" role="status" aria-live="polite">{message}</p>
        {sinToma && !uploads.progreso ? (
          <button type="button" onClick={() => setEtiquetar(siguienteSinToma(fotos, null))} className={cn("mb-2 min-h-11 text-nota text-acento underline underline-offset-4", focusRing)}>
            Etiquetar {sinToma} {sinToma === 1 ? "foto sin toma" : "fotos sin toma"}
          </button>
        ) : null}
        {visible.length || uploads.items.length ? (
          <ol className={cn("mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5", dragging && "touch-none select-none")} aria-label="Fotos subidas">
            {fotos.map((foto, index) => (
              <li key={foto.id} data-foto-index={index} className={cn("relative", dragging === foto.id && "z-10 scale-105 opacity-90 shadow-flotante")}>
                <button type="button" aria-label={`Foto ${index + 1}${foto.isCover ? ", portada" : ""}, ${foto.toma ? TOMA_LABEL[foto.toma] : "sin toma"}${foto.avisos.length ? `, ${avisoTexto(foto.avisos).toLowerCase()}` : ""}. Opciones`}
                  onPointerDown={(event) => startPress(event, foto.id)} onPointerMove={movePress} onPointerUp={endPress} onPointerCancel={endPress}
                  onContextMenu={(event) => event.preventDefault()}
                  onClick={() => { if (suppressClick.current) { suppressClick.current = false; return; } setEtiquetar(foto.id); }}
                  className={cn("block aspect-square w-full overflow-hidden rounded-[0.625rem] bg-grafito [-webkit-touch-callout:none]", focusRing)}>
                  {foto.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={foto.url} alt="" draggable={false} className="size-full object-cover" />
                  ) : null}
                </button>
                <span className={cn("etiqueta pointer-events-none absolute top-1.5 left-1.5 max-w-[calc(100%-2.5rem)] truncate rounded-full px-2 py-0.5 text-[0.625rem]", foto.toma ? "bg-noche/80 text-hueso" : "bg-noche/60 text-tabaco")}>
                  {foto.toma ? TOMA_LABEL[foto.toma] : "Sin toma"}
                </span>
                {foto.avisos.length ? (
                  <span className="pointer-events-none absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-noche/80 text-acento" title={avisoTexto(foto.avisos)}>
                    <AlertTriangle className="size-3.5" aria-hidden="true" />
                  </span>
                ) : null}
                {foto.avisos.length ? <p className="mt-1 text-meta text-acento">{avisoTexto(foto.avisos)}</p> : null}
                {foto.isCover ? <span className="badge pointer-events-none absolute bottom-1.5 left-1.5 [--punto:var(--color-acento)]">Portada</span> : null}
              </li>
            ))}
            {uploads.items.map((item) => (
              <li key={item.id} className="relative">
                <button type="button" disabled={item.state !== "error"} onClick={() => uploads.retry(item.id)}
                  aria-label={item.state === "error" ? `${item.name}: ${item.message ?? "no se subió"}. Toca para reintentar` : `${item.name}: ${STATE_LABEL[item.state]}`}
                  className={cn("relative block aspect-square w-full overflow-hidden rounded-[0.625rem] bg-grafito", focusRing)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.preview} alt="" className="size-full object-cover opacity-45" />
                  <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-2 text-center">
                    {item.state === "error" ? <RotateCw className="size-5 text-peligro" aria-hidden="true" /> : null}
                    <span className={cn("etiqueta text-meta", item.state === "error" ? "text-peligro" : "text-hueso")}>
                      {item.state === "subiendo" ? `${item.progress} %` : item.state === "reintentando" ? `Reintento ${item.attempt}` : STATE_LABEL[item.state]}
                    </span>
                  </span>
                  {item.state !== "error" ? (
                    <span className="absolute inset-x-2 bottom-2 h-1 overflow-hidden rounded-full bg-hueso/20" aria-hidden="true">
                      <span className="block h-full bg-acento transition-[width] duration-200" style={{ width: `${item.state === "lista" || item.state === "validando" ? 100 : item.progress}%` }} />
                    </span>
                  ) : null}
                </button>
                {item.state === "error" && item.message ? <p className="mt-1 text-meta text-arena">{item.message}</p> : null}
                {item.state === "error" ? (
                  <button type="button" onClick={() => uploads.dismiss(item.id)} className={cn("min-h-11 w-full text-nota text-arena underline underline-offset-4", focusRing)}>Descartar</button>
                ) : null}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-2 rounded-[0.875rem] border border-dashed border-punteado p-6 text-center text-nota text-arena">Todavía no hay fotos. Empieza por Frente ¾.</p>
        )}
      </section>

      <CamaraGuiada abierta={camara} hechas={hechas}
        onFoto={(file, toma) => uploads.add([file], toma ?? undefined)}
        onCerrar={() => setCamara(false)}
        onSinCamara={() => { setCamara(false); setMessage("Elige tus fotos de la galería."); gallery.current?.click(); }} />
      <Etiquetador fotos={fotos} inicio={etiquetar} onToma={ponerToma} onPortada={ponerPortada} onQuitar={(id) => void quitar(id)} onMover={mover} onCerrar={() => setEtiquetar(null)} />
    </div>
  );
}
