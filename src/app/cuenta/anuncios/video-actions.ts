"use server";

import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function finalizeListingVideoAction(input: string) {
  const id = z.uuid().parse(input);
  const user = await requireUser();
  const { error } = await createAdminClient().rpc("finalize_listing_video", {
    target_video_id: id, requester_id: user.id,
  });
  if (error) throw new Error("No se pudo verificar el tipo y tamaño del video.");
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
