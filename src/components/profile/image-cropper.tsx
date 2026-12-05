"use client";
/* eslint-disable @next/next/no-img-element -- vista previa local (blob:) antes de subir */

import { useEffect, useRef, useState } from "react";

type Point = { x: number; y: number };

/**
 * Recorte en el navegador antes de subir. Marco fijo (1:1 para avatar, 3:1 para portada): la foto se
 * arrastra para encuadrar y se acerca con el control. Exporta JPEG del tamaño final; el servidor
 * hace las variantes y quita EXIF (BR-25).
 */
export function ImageCropper({ file, aspect, outputWidth, round = false, onCancel, onDone }: {
  file: File; aspect: number; outputWidth: number; round?: boolean;
  onCancel: () => void; onDone: (blob: Blob, previewUrl: string) => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ start: Point; from: Point } | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setBox({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    const frameId = requestAnimationFrame(() => setUrl(objectUrl));
    return () => { cancelAnimationFrame(frameId); URL.revokeObjectURL(objectUrl); };
  }, [file]);

  // Escala base: la foto cubre el marco. El zoom multiplica esa escala.
  const frameSize = () => box;
  const baseScale = () => { const f = frameSize(); return natural.w ? Math.max(f.w / natural.w, f.h / natural.h) : 1; };
  const clamp = (next: Point, z = zoom): Point => {
    const f = frameSize(), s = baseScale() * z;
    const maxX = Math.max(0, (natural.w * s - f.w) / 2), maxY = Math.max(0, (natural.h * s - f.h) / 2);
    return { x: Math.min(maxX, Math.max(-maxX, next.x)), y: Math.min(maxY, Math.max(-maxY, next.y)) };
  };

  const exportCrop = async () => {
    const f = frameSize(), s = baseScale() * zoom;
    // Rectángulo visible en coordenadas de la imagen original.
    const sw = f.w / s, sh = f.h / s;
    const sx = natural.w / 2 - offset.x / s - sw / 2, sy = natural.h / 2 - offset.y / s - sh / 2;
    const canvas = document.createElement("canvas");
    canvas.width = outputWidth; canvas.height = Math.round(outputWidth / aspect);
    const image = new Image(); image.src = url!; await image.decode();
    canvas.getContext("2d")!.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => { if (blob) onDone(blob, URL.createObjectURL(blob)); }, "image/jpeg", 0.9);
  };

  const s = baseScale() * zoom;
  return (
    <div className="grid gap-4">
      <div ref={frame} className={`relative w-full touch-none overflow-hidden bg-campo ${round ? "rounded-full" : "rounded-md"} cursor-grab active:cursor-grabbing`}
        style={{ aspectRatio: String(aspect), maxWidth: round ? 320 : undefined }}
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); drag.current = { start: { x: event.clientX, y: event.clientY }, from: offset }; }}
        onPointerMove={(event) => { const d = drag.current; if (d) setOffset(clamp({ x: d.from.x + event.clientX - d.start.x, y: d.from.y + event.clientY - d.start.y })); }}
        onPointerUp={() => { drag.current = null; }}>
        {url ? <img src={url} alt="Vista previa del recorte" draggable={false} onLoad={(event) => setNatural({ w: event.currentTarget.naturalWidth, h: event.currentTarget.naturalHeight })}
          className="pointer-events-none absolute top-1/2 left-1/2 max-w-none select-none"
          style={{ width: natural.w * s || "100%", transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))` }} /> : null}
      </div>
      <label className="grid max-w-xs gap-1.5 text-sm font-semibold">
        Acercar
        <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(event) => { const z = Number(event.target.value); setZoom(z); setOffset((o) => clamp(o, z)); }} />
      </label>
      <p className="text-sm text-arena">Arrastra la foto para encuadrarla.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={exportCrop} disabled={!natural.w} className="min-h-11 bg-hueso px-5 text-sm font-bold text-noche hover:bg-hueso/90 disabled:opacity-50 rounded-full">Usar este recorte</button>
        <button type="button" onClick={onCancel} className="min-h-11 px-5 text-sm font-semibold underline-offset-4 hover:underline">Cancelar</button>
      </div>
    </div>
  );
}
