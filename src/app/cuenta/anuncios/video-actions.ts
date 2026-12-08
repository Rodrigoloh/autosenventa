"use server";

import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const probe = promisify(execFile);
const maxBytes = 200_000_000;

export async function finalizeListingVideoAction(input: string) {
  const id = z.uuid().parse(input);
  const user = await requireUser();
  const client = await createClient();
  const { data: video } = await client.from("listing_videos").select("storage_path,status,listing_id").eq("id", id).maybeSingle();
  if (!video?.storage_path || video.status !== "processing") throw new Error("Video pendiente no disponible.");
  const { data: listing } = await client.from("listings").select("id").eq("id", video.listing_id)
    .eq("owner_id", user.id).in("status", ["draft", "changes_requested"]).is("deletion_started_at", null).maybeSingle();
  if (!listing) throw new Error("Anuncio no editable.");

  const admin = createAdminClient();
  const { data: signed } = await admin.storage.from("listing-videos").createSignedUrl(video.storage_path, 120);
  if (!signed) throw new Error("No se pudo leer el video.");
  const dir = await mkdtemp(join(tmpdir(), "drvn-video-"));
  try {
    const path = join(dir, "upload");
    const response = await fetch(signed.signedUrl, { signal: AbortSignal.timeout(90_000) });
    if (!response.ok || !response.body) throw new Error("No se pudo leer el video.");
    let bytes = 0;
    const limit = new Transform({
      transform(chunk: Buffer, _encoding, done) {
        bytes += chunk.length;
        done(bytes > maxBytes ? new Error("Video mayor de 200 MB.") : null, chunk);
      },
    });
    await pipeline(Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]), limit, createWriteStream(path));
    const { stdout } = await probe(process.env.DRVN_FFPROBE_PATH || "ffprobe", [
      "-v", "error", "-protocol_whitelist", "file", "-f", "mov", "-i", path,
      "-show_entries", "format=duration:stream=codec_type", "-of", "json",
    ], { timeout: 25_000, maxBuffer: 128_000 });
    const info = JSON.parse(stdout);
    const duration = Number(info.format?.duration);
    if (!info.streams?.some((stream: { codec_type: string }) => stream.codec_type === "video") ||
        !Number.isFinite(duration) || duration <= 0 || duration > 60) throw new Error("Video inválido o mayor de 60 segundos.");
    const { error } = await admin.rpc("finalize_listing_video", {
      target_video_id: id, requester_id: user.id, verified_duration: duration,
    });
    if (error) throw new Error("No se pudo finalizar el video.");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function removeListingVideoAction(input: string) {
  const id = z.uuid().parse(input);
  const client = await createClient();
  const { data: path, error } = await client.rpc("detach_listing_video", { target_listing_id: id });
  if (error) throw new Error("No se pudo quitar el video.");
  if (path) {
    const { error: cleanup } = await createAdminClient().storage.from("listing-videos").remove([path]);
    if (cleanup) throw new Error("Video desvinculado. No se pudo limpiar el archivo.");
  }
}
