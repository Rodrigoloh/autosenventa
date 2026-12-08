"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { finalizeListingVideoAction, removeListingVideoAction } from "@/app/cuenta/anuncios/video-actions";
import { getListingVideoUrlAction } from "@/app/cuenta/anuncios/video-url-action";
import { MAX_LISTING_VIDEO_BYTES, MAX_LISTING_VIDEO_MB } from "@/lib/listing-video-limits";
import { createClient } from "@/lib/supabase/client";

export function ListingVideoUpload({ listingId, existing }: {
  listingId: string;
  existing?: { id: string; status: string };
}) {
  const router = useRouter();
  const [file, setFile] = useState<File>();
  const [message, setMessage] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function run(task: () => Promise<void>) {
    setMessage("");
    start(async () => {
      try { await task(); }
      catch (error) { setMessage(error instanceof Error ? error.message : "No se pudo procesar el video."); }
      finally { router.refresh(); }
    });
  }

  function upload() {
    if (!file || !["video/mp4", "video/quicktime"].includes(file.type) || (file.size < 1 || file.size > MAX_LISTING_VIDEO_BYTES)) {
      setMessage(`Selecciona un MP4 o MOV de hasta ${MAX_LISTING_VIDEO_MB} MB.`);
      return;
    }
    run(async () => {
      const client = createClient();
      const { data, error } = await client.rpc("reserve_listing_video", {
        target_listing_id: listingId, target_mime: file.type,
      }).single<{ video_id: string; object_path: string }>();
      if (error || !data) throw new Error("No se pudo reservar el video.");
      const result = await client.storage.from("listing-videos").upload(data.object_path, file, { contentType: file.type, upsert: false });
      if (result.error) throw new Error("La subida falló. Quita la reserva para intentar de nuevo.");
      await finalizeListingVideoAction(data.video_id);
      setFile(undefined);
      setMessage("Video guardado.");
    });
  }

  return <div className="mt-4 space-y-3">
    {existing ? (
      <div className="flex flex-wrap gap-4">
        {existing.status === "ready"
          ? <button type="button" disabled={busy} onClick={() => run(async () => setUrl(await getListingVideoUrlAction(listingId)))}>Ver video</button>
          : <button type="button" disabled={busy} onClick={() => run(async () => finalizeListingVideoAction(existing.id))}>Reintentar verificación</button>}
        <button type="button" disabled={busy} onClick={() => run(async () => {
          setUrl(null);
          await removeListingVideoAction(listingId);
        })}>Quitar video</button>
      </div>
    ) : <>
      <label className="block">MP4 o MOV, hasta 60 segundos y {MAX_LISTING_VIDEO_MB} MB
        <input className="block" type="file" accept="video/mp4,video/quicktime,.mp4,.mov" onChange={event => setFile(event.target.files?.[0])} />
      </label>
      <button type="button" disabled={busy || !file} onClick={upload}>Subir video</button>
    </>}
    {url && <video src={url} controls preload="metadata" aria-label="Video del anuncio" />}
    <p role="status">{busy ? "Procesando video…" : message}</p>
  </div>;
}
