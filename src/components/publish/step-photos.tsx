"use client";

import { Camera, Check, Images, RotateCw, Star } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { deleteListingPhotoAction, reorderListingPhotosAction, setListingPhotoCoverAction } from "@/app/cuenta/anuncios/photo-actions";
import { focusRing } from "@/components/ui/styles";
import { MIN_PHOTOS } from "@/lib/listing-completeness";
import { MAX_LISTING_PHOTOS } from "@/lib/listing-photo-validation";
import { readPublishExtras, writePublishExtras } from "@/lib/publish-local";
import { PendingPhotoUploads } from "@/components/pending-photo-uploads";
import { cn } from "@/lib/utils";
import { BottomSheet, FieldShell, primaryButton, secondaryButton } from "./fields";
import { SHOTS, ShotSilhouette, type ShotKey } from "./shot-silhouettes";
import type { WizardContext, WizardPhoto } from "./types";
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

export function StepPhotos({ ctx }: { ctx: WizardContext }) {
  const { listingId, photos, setPhotos, errorFor } = ctx;
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const pendingShot = useRef<ShotKey | undefined>(undefined);
  // Guía de tomas guardada en este navegador (BR-12/BR-28). En el servidor no hay datos: se lee después de hidratar.
  const stored = useSyncExternalStore(subscribeNothing, () => window.localStorage.getItem(`drvn:publicar:${listingId}`) ?? "", () => null);
  const [changedShots, setShots] = useState<Record<string, string> | null>(null);
  const shots = changedShots ?? (stored ? readPublishExtras(listingId).shots ?? {} : {});
  const [selected, setSelected] = useState<WizardPhoto | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [message, setMessage] = useState("");
  const [dragging, setDragging] = useState<string | null>(null);
  const press = useRef<{ id: string; x: number; y: number; timer: ReturnType<typeof setTimeout>; active: boolean } | null>(null);
  const suppressClick = useRef(false);
  const before = useRef<string[]>([]);

  const visible = photos.filter((photo) => !photo.deletionPending);
  const liveIds = new Set(visible.map((photo) => photo.id));
  const covered = (shot: ShotKey) => Boolean(shots[shot] && liveIds.has(shots[shot]));

  const onUploaded = useCallback((mediaId: string, shot?: string) => {
    setShots((previous) => {
      const current = previous ?? readPublishExtras(listingId).shots ?? {};
      const present = new Set(Object.values(current));
      // Sin toma elegida, la foto cubre la primera toma pendiente de la guía, en orden.
      const target = shot ?? SHOTS.map(([key]) => key).find((key) => !current[key] || !present.has(current[key]));
      if (!target || (current[target] && shot === undefined)) return current;
      const next = { ...current, [target]: mediaId };
      writePublishExtras(listingId, { shots: next });
      return next;
    });
    ctx.onPhotoUploaded();
  }, [ctx, listingId]);
  const uploads = usePhotoUploads({ listingId, onUploaded });
  const inFlight = uploads.items.filter((item) => item.state !== "lista" && item.state !== "error").length;
  const remaining = Math.max(0, MAX_LISTING_PHOTOS - visible.length - inFlight);

  // Las subidas terminadas se quitan de la cola cuando su foto ya llegó del servidor.
  useEffect(() => {
    const done = uploads.items.filter((item) => item.state === "lista");
    if (!done.length) return;
    const timeout = setTimeout(() => done.forEach((item) => uploads.dismiss(item.id)), 1200);
    return () => clearTimeout(timeout);
  }, [uploads]);

  const pick = (list: FileList | null, shot?: ShotKey) => {
    if (!list?.length) return;
    const files = Array.from(list).slice(0, remaining);
    if (files.length < list.length) setMessage(`Solo caben ${remaining} fotos más; el máximo es ${MAX_LISTING_PHOTOS}.`);
    uploads.add(files, shot);
  };

  const saveOrder = async (ids: string[], previous: string[]) => {
    if (ids.join() === previous.join()) return;
    setMessage("Guardando el orden…");
    const result = await reorderListingPhotosAction({ listingId, mediaIds: ids });
    if (!result.ok) setPhotos((current) => previous.map((id) => current.find((photo) => photo.id === id)!).filter(Boolean));
    setMessage(result.ok ? "Orden guardado." : result.message);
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
      void saveOrder(photos.map((photo) => photo.id), before.current);
    }
  };
  useEffect(() => {
    if (!dragging) return;
    const block = (event: TouchEvent) => event.preventDefault();
    document.addEventListener("touchmove", block, { passive: false });
    return () => document.removeEventListener("touchmove", block);
  }, [dragging]);

  const act = async (kind: "cover" | "earlier" | "later" | "remove") => {
    if (!selected) return;
    const index = visible.findIndex((photo) => photo.id === selected.id);
    if (kind === "cover") {
      setPhotos((list) => list.map((photo) => ({ ...photo, isCover: photo.id === selected.id })));
      setSelected(null);
      const result = await setListingPhotoCoverAction(selected.id);
      setMessage(result.message);
    } else if (kind === "remove") {
      setPhotos((list) => list.filter((photo) => photo.id !== selected.id));
      const result = await deleteListingPhotoAction(selected.id);
      setMessage(result.ok ? "Foto quitada." : result.message);
    } else {
      const to = kind === "earlier" ? index - 1 : index + 1;
      if (to < 0 || to >= visible.length) return;
      const previous = visible.map((photo) => photo.id);
      const next = move(visible, index, to);
      setPhotos(next);
      await saveOrder(next.map((photo) => photo.id), previous);
      return;
    }
    setSelected(null);
    setConfirmRemove(false);
  };

  const count = visible.length;
  return (
    <div className="space-y-8">
      <PendingPhotoUploads uploads={ctx.pendingUploads} />
      <FieldShell field="photos" label="Fotos del auto" required error={errorFor("photos")}
        help={`Mínimo ${MIN_PHOTOS}; lo ideal son de 12 a 20. Sin filtros ni marcas de agua.`}
        counter={<span className={count >= MIN_PHOTOS ? "text-exito" : undefined}>{count} / {MIN_PHOTOS} mínimo</span>}>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" disabled={!ctx.hydrated || !remaining} onClick={() => { pendingShot.current = undefined; camera.current?.click(); }}
            className={cn("flex min-h-28 flex-col items-center justify-center gap-2 rounded-[1rem] bg-hueso px-3 text-base text-noche disabled:opacity-40", focusRing)}>
            <Camera className="size-7" aria-hidden="true" />Tomar foto
          </button>
          <button type="button" disabled={!ctx.hydrated || !remaining} onClick={() => gallery.current?.click()}
            className={cn("flex min-h-28 flex-col items-center justify-center gap-2 rounded-[1rem] border border-borde-control bg-campo px-3 text-base text-hueso disabled:opacity-40", focusRing)}>
            <Images className="size-7" aria-hidden="true" />Elegir de la galería
          </button>
        </div>
        <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true"
          onChange={(event) => { pick(event.target.files, pendingShot.current); event.target.value = ""; }} />
        <input ref={gallery} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden="true"
          onChange={(event) => { pick(event.target.files); event.target.value = ""; }} />
      </FieldShell>

      <section aria-labelledby="guia-tomas">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="guia-tomas" className="text-guia text-hueso">Guía de tomas</h2>
          <p className="etiqueta text-meta text-tabaco">{SHOTS.filter(([shot]) => covered(shot)).length} de {SHOTS.length}</p>
        </div>
        <p className="mt-1 text-nota text-arena">Toca una toma para fotografiarla. Se marca cuando la foto se sube.</p>
        <ul className="mt-4 grid grid-cols-3 gap-2.5">
          {SHOTS.map(([shot, label]) => {
            const done = covered(shot);
            return (
              <li key={shot}>
                <button type="button" disabled={!remaining && !done} onClick={() => { pendingShot.current = shot; camera.current?.click(); }}
                  aria-label={`${label}${done ? ", lista" : ", pendiente"}`}
                  className={cn("relative flex min-h-24 w-full flex-col items-center justify-center gap-1.5 rounded-[0.875rem] border px-2 py-3 text-nota", focusRing,
                    done ? "border-exito/50 bg-exito-suave text-hueso" : "border-dashed border-punteado text-arena")}>
                  <ShotSilhouette shot={shot} className={cn("h-8 w-13", done ? "text-exito" : "text-arena")} />
                  {label}
                  {done ? <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-exito text-noche"><Check className="size-3.5" aria-hidden="true" /></span> : null}
                </button>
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
        <p className="mt-1 text-nota text-arena">Toca una foto para hacerla portada o quitarla. Mantén presionada para moverla.</p>
        <p className="mt-2 min-h-5 text-nota text-arena" role="status" aria-live="polite">{message}</p>
        {visible.length || uploads.items.length ? (
          <ol className={cn("mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4", dragging && "touch-none select-none")} aria-label="Fotos subidas">
            {visible.map((photo, index) => (
              <li key={photo.id} data-foto-index={index} className={cn("relative", dragging === photo.id && "z-10 scale-105 opacity-90 shadow-flotante")}>
                <button type="button" aria-label={`Foto ${index + 1}${photo.isCover ? ", portada" : ""}. Opciones`}
                  onPointerDown={(event) => startPress(event, photo.id)} onPointerMove={movePress} onPointerUp={endPress} onPointerCancel={endPress}
                  onContextMenu={(event) => event.preventDefault()}
                  onClick={() => { if (suppressClick.current) { suppressClick.current = false; return; } setSelected(photo); }}
                  className={cn("block aspect-square w-full overflow-hidden rounded-[0.625rem] bg-grafito [-webkit-touch-callout:none]", focusRing)}>
                  {photo.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo.url} alt="" draggable={false} className="size-full object-cover" />
                  ) : null}
                </button>
                {photo.isCover ? <span className="badge pointer-events-none absolute bottom-1.5 left-1.5 [--punto:var(--color-acento)]">Portada</span> : null}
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
                {item.state === "error" ? (
                  <button type="button" onClick={() => uploads.dismiss(item.id)} className={cn("mt-1 min-h-12 w-full text-nota text-arena underline underline-offset-4", focusRing)}>Descartar</button>
                ) : null}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-2 rounded-[0.875rem] border border-dashed border-punteado p-6 text-center text-nota text-arena">Todavía no hay fotos. Empieza por la guía de tomas.</p>
        )}
      </section>

      <BottomSheet open={Boolean(selected)} onOpenChange={(open) => { if (!open) { setSelected(null); setConfirmRemove(false); } }}
        title={selected ? `Foto ${visible.findIndex((photo) => photo.id === selected.id) + 1}` : "Foto"}>
        {selected ? (
          confirmRemove ? (
            <div className="space-y-4">
              <p className="text-base text-hueso">¿Quitar esta foto? No se puede recuperar.</p>
              <div className="flex gap-3">
                <button type="button" onClick={() => setConfirmRemove(false)} className={cn(secondaryButton, "flex-1")}>Cancelar</button>
                <button type="button" onClick={() => void act("remove")} className={cn(primaryButton, "bg-peligro hover:bg-peligro/90")}>Quitar foto</button>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-linea">
              <li><button type="button" disabled={selected.isCover} onClick={() => void act("cover")} className={cn("flex min-h-13 w-full items-center gap-3 text-left text-base disabled:text-tabaco", focusRing)}><Star className="size-5" aria-hidden="true" />{selected.isCover ? "Ya es la portada" : "Usar como portada"}</button></li>
              <li><button type="button" disabled={visible[0]?.id === selected.id} onClick={() => void act("earlier")} className={cn("flex min-h-13 w-full items-center text-left text-base disabled:text-tabaco", focusRing)}>Mover antes</button></li>
              <li><button type="button" disabled={visible.at(-1)?.id === selected.id} onClick={() => void act("later")} className={cn("flex min-h-13 w-full items-center text-left text-base disabled:text-tabaco", focusRing)}>Mover después</button></li>
              <li><button type="button" onClick={() => setConfirmRemove(true)} className={cn("flex min-h-13 w-full items-center text-left text-base text-peligro", focusRing)}>Quitar foto</button></li>
            </ul>
          )
        ) : null}
      </BottomSheet>
    </div>
  );
}
