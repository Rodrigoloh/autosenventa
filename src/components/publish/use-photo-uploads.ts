"use client";

import { useCallback, useRef, useState } from "react";
import { cancelPhotoUploadAction, finalizePhotoUploadAction, reservePhotoUploadAction } from "@/app/cuenta/anuncios/photo-actions";
import { avisosDe, brilloMedio, grises, LADO_ANALISIS, varianzaLaplaciano, type AvisoCalidad } from "@/lib/captura/calidad";
import { MAX_PHOTO_BYTES, MAX_PHOTO_PIXELS, PHOTO_MIME_TYPES } from "@/lib/listing-photo-validation";

export type UploadState = "comprimiendo" | "en-fila" | "subiendo" | "reintentando" | "validando" | "lista" | "error";
export type UploadItem = {
  id: string; name: string; preview: string; state: UploadState; progress: number; message?: string; shot?: string; attempt: number;
  /** Avisos de la revisión local de calidad. Nunca bloquean. */
  avisos: AvisoCalidad[];
  lote: number;
};

/** Trabajos simultáneos (comprimir y subir). */
export const PARALELO = 3;

const LONG_EDGE = 2400;
const QUALITY = 0.88;
const THUMB_EDGE = 768;
const RETRIES = 3;

/**
 * Reduce en el teléfono las fotos grandes (a 2400 px en el lado largo, JPEG 88 %) y convierte formatos que el
 * servidor no acepta, como HEIC, si el navegador sabe leerlos. Si no hace falta, devuelve el archivo tal cual.
 */
export async function compressPhoto(file: File): Promise<File> {
  const allowed = (PHOTO_MIME_TYPES as readonly string[]).includes(file.type);
  if (allowed && file.size <= 2.5 * 1024 * 1024) return file;
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch { return file; }
  const scale = Math.min(1, LONG_EDGE / Math.max(bitmap.width, bitmap.height), Math.sqrt(MAX_PHOTO_PIXELS / (bitmap.width * bitmap.height)));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
  if (!blob || (allowed && blob.size >= file.size)) return file;
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}

const esHeic = (file: File) => /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);

/**
 * Miniatura de 768 px para la interfaz y revisión de calidad sobre una copia en gris de 256 px.
 * Si el navegador no puede abrir la foto (HEIC en Chrome, por ejemplo) devuelve null.
 */
export async function analizarFoto(file: File): Promise<{ preview: string; avisos: AvisoCalidad[]; width: number; height: number } | null> {
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch { return null; }
  const draw = (edge: number) => {
    const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d", { willReadFrequently: edge === LADO_ANALISIS });
    context?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { canvas, context };
  };
  const small = draw(LADO_ANALISIS);
  const pixels = small.context?.getImageData(0, 0, small.canvas.width, small.canvas.height).data;
  const gris = pixels ? grises(pixels, small.canvas.width, small.canvas.height) : new Float32Array();
  const avisos = avisosDe({
    ladoMayor: Math.max(bitmap.width, bitmap.height),
    brillo: brilloMedio(gris),
    nitidez: varianzaLaplaciano(gris, small.canvas.width, small.canvas.height),
  });
  const thumb = draw(THUMB_EDGE);
  const blob = await new Promise<Blob | null>((resolve) => thumb.canvas.toBlob(resolve, "image/jpeg", 0.8));
  const result = { preview: blob ? URL.createObjectURL(blob) : URL.createObjectURL(file), avisos, width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return result;
}

/** PUT al URL firmado como lo hace supabase-js, pero con XHR para conocer el avance. */
function putSigned(storagePath: string, token: string, file: File, onProgress: (ratio: number) => void) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
  const url = new URL(`${base}/storage/v1/object/upload/sign/listing-media/${storagePath.replace(/^\/+/, "")}`);
  url.searchParams.set("token", token);
  const body = new FormData();
  body.append("cacheControl", "3600");
  body.append("", file);
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url.toString());
    xhr.setRequestHeader("apikey", key);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(event.loaded / event.total); };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(String(xhr.status))));
    xhr.onerror = () => reject(new Error("network"));
    xhr.ontimeout = () => reject(new Error("timeout"));
    xhr.timeout = 120_000;
    xhr.send(body);
  });
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const extension = (file: File) => file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";

/**
 * Cola de subidas con tres trabajos a la vez. Cada foto: revisar → comprimir → reservar → subir con avance → validar.
 * Si la red falla, reintenta solo hasta tres veces (1, 2 y 4 s) con la misma reserva; si aun así falla, la cancela
 * y queda «Reintentar». `onUploaded` recibe la toma (si la foto se tomó con la guía) y los avisos de calidad.
 */
export function usePhotoUploads({ listingId, onUploaded }: { listingId: string; onUploaded: (mediaId: string, shot: string | undefined, avisos: AvisoCalidad[]) => void }) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const files = useRef(new Map<string, File>());
  const pending = useRef<{ id: string; shot?: string }[]>([]);
  const active = useRef(0);
  const lote = useRef(0);
  const [loteActual, setLoteActual] = useState(0);
  const avisos = useRef(new Map<string, AvisoCalidad[]>());

  const update = useCallback((id: string, patch: Partial<UploadItem>) => {
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));
  }, []);

  const run = useCallback(async (id: string, shot?: string) => {
    const original = files.current.get(id);
    if (!original) return;
    update(id, { state: "comprimiendo", progress: 0, message: undefined });
    if (!avisos.current.has(id)) {
      const analysis = await analizarFoto(original);
      if (!analysis && esHeic(original)) {
        update(id, { state: "error", message: "Tu navegador no abre esta foto HEIC: cámbiala a JPG." });
        return;
      }
      avisos.current.set(id, analysis?.avisos ?? []);
      if (analysis) setItems((current) => current.map((item) => {
        if (item.id !== id) return item;
        URL.revokeObjectURL(item.preview);
        return { ...item, preview: analysis.preview, avisos: analysis.avisos };
      }));
    }
    const file = await compressPhoto(original);
    if (!(PHOTO_MIME_TYPES as readonly string[]).includes(file.type) || file.size > MAX_PHOTO_BYTES) {
      update(id, { state: "error", message: file.size > MAX_PHOTO_BYTES ? "Pesa más de 10 MB." : "Ese formato no se puede subir. Usa JPG, PNG o WebP." });
      return;
    }
    let reservation: Awaited<ReturnType<typeof reservePhotoUploadAction>> | null = null;
    for (let attempt = 0; attempt <= RETRIES && !reservation; attempt += 1) {
      try {
        const result = await reservePhotoUploadAction({ listingId, originalName: file.name, mimeType: file.type, sizeBytes: file.size, extension: extension(file) });
        if (!result.ok) { update(id, { state: "error", message: result.message }); return; }
        reservation = result;
      } catch {
        if (attempt === RETRIES) { update(id, { state: "error", message: "Sin conexión. Toca para reintentar." }); return; }
        update(id, { state: "reintentando", attempt: attempt + 1 });
        await wait(1000 * 2 ** attempt);
      }
    }
    if (!reservation?.ok) return;

    let uploaded = false;
    for (let attempt = 0; attempt <= RETRIES && !uploaded; attempt += 1) {
      update(id, { state: attempt ? "reintentando" : "subiendo", attempt });
      try {
        await putSigned(reservation.storagePath, reservation.token, file, (ratio) => update(id, { state: "subiendo", progress: Math.round(ratio * 100) }));
        uploaded = true;
      } catch {
        if (attempt < RETRIES) await wait(1000 * 2 ** attempt);
      }
    }
    if (!uploaded) {
      await cancelPhotoUploadAction(reservation.reservationId).catch(() => null);
      update(id, { state: "error", message: "No pudimos subirla. Toca para reintentar." });
      return;
    }
    update(id, { state: "validando", progress: 100 });
    // TODO(BR-30): finalizePhotoUploadAction(reservationId, shot) guarda la toma en el servidor.
    const finalized = await finalizePhotoUploadAction(reservation.reservationId).catch(() => null);
    if (!finalized?.ok) {
      await cancelPhotoUploadAction(reservation.reservationId).catch(() => null);
      update(id, { state: "error", message: finalized?.message ?? "No pudimos validarla. Toca para reintentar." });
      return;
    }
    update(id, { state: "lista" });
    files.current.delete(id);
    onUploaded(finalized.mediaId, shot, avisos.current.get(id) ?? []);
  }, [listingId, onUploaded, update]);

  const pump = useCallback(() => {
    // Hasta tres trabajadores; cada uno toma la siguiente foto de la fila hasta vaciarla.
    for (let libres = Math.min(PARALELO - active.current, pending.current.length); libres > 0; libres -= 1) {
      active.current += 1;
      void (async () => {
        for (let next = pending.current.shift(); next; next = pending.current.shift()) await run(next.id, next.shot).catch(() => undefined);
        active.current -= 1;
      })();
    }
  }, [run]);

  const enqueue = useCallback((id: string, shot?: string) => {
    pending.current.push({ id, shot });
    pump();
  }, [pump]);

  const add = useCallback((list: FileList | File[] | null, shot?: string) => {
    if (!list) return;
    // Un lote nuevo empieza cuando no queda nada en curso; si hay, las fotos se suman al lote actual.
    if (!active.current && !pending.current.length) { lote.current += 1; setLoteActual(lote.current); }
    const added: UploadItem[] = Array.from(list).map((file) => {
      const id = crypto.randomUUID();
      files.current.set(id, file);
      return { id, name: file.name, preview: URL.createObjectURL(file), state: "en-fila" as const, progress: 0, shot, attempt: 0, avisos: [], lote: lote.current };
    });
    setItems((current) => [...current, ...added]);
    for (const item of added) enqueue(item.id, shot);
  }, [enqueue]);

  const retry = useCallback((id: string) => {
    const item = items.find((candidate) => candidate.id === id);
    if (item && files.current.has(id)) enqueue(id, item.shot);
  }, [enqueue, items]);

  const dismiss = useCallback((id: string) => {
    files.current.delete(id);
    avisos.current.delete(id);
    setItems((current) => current.filter((item) => {
      if (item.id === id) URL.revokeObjectURL(item.preview);
      return item.id !== id;
    }));
  }, []);

  // «Cargando 4 de 12»: las del lote actual que ya terminaron (bien o con error) más la que va.
  const actual = items.filter((item) => item.lote === loteActual);
  const terminadas = actual.filter((item) => item.state === "lista" || item.state === "error").length;
  const progreso = actual.length && terminadas < actual.length ? { total: actual.length, actual: Math.min(actual.length, terminadas + 1) } : null;

  return { items, add, retry, dismiss, progreso };
}
