"use client";

import { useState, useTransition } from "react";
import { getListingVideoUrlAction } from "@/app/cuenta/anuncios/video-url-action";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

/** Video subido (BR-33) para revisar antes de aprobar: la URL firmada dura 120 s, así que se pide al tocar. */
export function VideoRevision({ listingId, status }: { listingId: string; status: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  if (status !== "ready") return <p className="mt-3 text-nota text-arena">El vendedor subió un video, pero todavía no pasa la verificación.</p>;
  return (
    <div className="mt-3 grid gap-3">
      {url ? <video src={url} controls playsInline preload="metadata" aria-label="Video del anuncio" className="aspect-video w-full max-w-2xl rounded-[0.75rem] bg-tarjeta" /> : (
        <button type="button" disabled={pending} onClick={() => start(async () => { const signed = await getListingVideoUrlAction(listingId); if (signed) setUrl(signed); else setError("No pudimos abrir el video."); })}
          className={cn("min-h-11 w-max rounded-full border border-borde-control px-5 text-nota text-hueso hover:border-hueso disabled:opacity-50", focusRing)}>
          {pending ? "Abriendo…" : "Ver video subido"}
        </button>
      )}
      {error ? <p role="alert" className="text-nota text-peligro">{error}</p> : null}
    </div>
  );
}
