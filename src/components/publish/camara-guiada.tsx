"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { focusRing } from "@/components/ui/styles";
import { siluetaDe, TOMAS_GUIADAS, type TomaGuiada } from "@/lib/captura/tomas";
import { cn } from "@/lib/utils";

const LADO = 2400;
const CALIDAD = 0.88;

/** ¿El navegador puede abrir la cámara dentro del sitio? (HTTPS y getUserMedia). */
export const camaraDisponible = () => typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia) && window.isSecureContext;

/**
 * Cámara dentro del sitio con silueta guía por toma: Frente ¾ → Perfil → Trasera → Interior → Tablero con km → Motor,
 * y luego «Extras» libres. La toma queda asignada por el paso en que se tomó. Se puede saltar una toma.
 * Si la cámara no abre (sin permiso, sin cámara o sin HTTPS) llama a `onSinCamara` para ofrecer la galería.
 */
export function CamaraGuiada({ abierta, hechas, onFoto, onCerrar, onSinCamara }: {
  abierta: boolean;
  /** Tomas que ya tienen foto: la guía empieza por la primera pendiente. */
  hechas: readonly string[];
  onFoto: (file: File, toma: TomaGuiada | null) => void;
  onCerrar: () => void;
  onSinCamara: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [paso, setPaso] = useState(0);
  const [lista, setLista] = useState(false);
  const [destello, setDestello] = useState(false);
  const [contador, setContador] = useState(0);

  const detener = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }, []);

  useEffect(() => {
    if (!abierta) return;
    let cancel = false;
    const first = TOMAS_GUIADAS.findIndex(([toma]) => !hechas.includes(toma));
    queueMicrotask(() => { setPaso(first < 0 ? TOMAS_GUIADAS.length : first); setContador(0); setLista(false); });
    (async () => {
      try {
        if (!camaraDisponible()) throw new Error("sin cámara");
        const media = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 2560 }, height: { ideal: 1920 } }, audio: false,
        });
        if (cancel) { media.getTracks().forEach((track) => track.stop()); return; }
        stream.current = media;
        if (video.current) { video.current.srcObject = media; await video.current.play().catch(() => undefined); }
        setLista(true);
      } catch {
        if (!cancel) onSinCamara();
      }
    })();
    return () => { cancel = true; detener(); };
    // `hechas` solo decide el primer paso al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierta]);

  const toma = paso < TOMAS_GUIADAS.length ? TOMAS_GUIADAS[paso] : null;

  const disparar = async () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const scale = Math.min(1, LADO / Math.max(v.videoWidth, v.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    canvas.getContext("2d")?.drawImage(v, 0, 0, canvas.width, canvas.height);
    setDestello(true);
    setTimeout(() => setDestello(false), 120);
    navigator.vibrate?.(10);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", CALIDAD));
    if (!blob) return;
    const nombre = `${toma ? toma[0] : "extra"}-${Date.now()}.jpg`;
    onFoto(new File([blob], nombre, { type: "image/jpeg" }), toma ? toma[0] : null);
    setContador((n) => n + 1);
    if (toma) setPaso((p) => p + 1);
  };

  if (!abierta) return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Cámara guiada" className="cromo-privado fixed inset-0 z-[60] flex flex-col bg-noche text-hueso">
      <div className="flex items-center justify-between gap-3 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3">
        <button type="button" onClick={() => { detener(); onCerrar(); }} aria-label="Cerrar cámara" className={cn("grid size-11 place-items-center rounded-full", focusRing)}>
          <X className="size-6" aria-hidden="true" />
        </button>
        <p className="text-center" aria-live="polite">
          <span className="etiqueta block text-meta text-tabaco">{toma ? `Toma ${paso + 1} de ${TOMAS_GUIADAS.length}` : "Extras"}</span>
          <span className="text-guia">{toma ? toma[1] : "Lo que quieras mostrar"}</span>
        </p>
        <span className="etiqueta min-w-11 text-right text-meta text-tabaco">{contador ? `${contador} ${contador === 1 ? "foto" : "fotos"}` : ""}</span>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden bg-black">
        <video ref={video} playsInline muted className="size-full object-cover" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={siluetaDe(toma ? toma[0] : null)} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 m-auto w-[88%] max-w-xl" />
        {!lista ? <p className="absolute inset-0 grid place-items-center text-nota text-arena">Abriendo la cámara…</p> : null}
        {destello ? <span className="absolute inset-0 bg-hueso/40" aria-hidden="true" /> : null}
      </div>

      <div className="grid grid-cols-3 items-center px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
        <button type="button" onClick={() => setPaso((p) => Math.min(p + 1, TOMAS_GUIADAS.length))} disabled={!toma}
          className={cn("min-h-11 justify-self-start px-2 text-nota text-arena disabled:invisible", focusRing)}>Saltar toma</button>
        <button type="button" onClick={() => void disparar()} disabled={!lista} aria-label={toma ? `Tomar foto: ${toma[1]}` : "Tomar foto extra"}
          className={cn("size-18 justify-self-center rounded-full border-4 border-hueso bg-hueso/15 active:bg-hueso/40 disabled:opacity-40", focusRing)} />
        <button type="button" onClick={() => { detener(); onCerrar(); }} className={cn("min-h-11 justify-self-end px-2 text-nota text-hueso", focusRing)}>Listo</button>
      </div>
    </div>,
    document.body,
  );
}
