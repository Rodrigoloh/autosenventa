"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { spotErrors, type SpotCommand, type SpotError, type SpotResult, type SpotWriteResult } from "@/lib/spots-types";

export async function mutateSpotAction(command: SpotCommand): Promise<SpotResult<SpotWriteResult>> {
  if (!command || typeof command.operation !== "string" ||
      ("spotId" in command && !z.uuid().safeParse(command.spotId).success)) {
    return { ok: false, error: "SPOT_INVALID_INPUT" };
  }
  const client = await createClient();
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError || !auth.user) return { ok: false, error: "SPOT_AUTH_REQUIRED" };
  const { data, error } = await client.rpc("mutate_spot", {
    operation: command.operation,
    target_spot_id: "spotId" in command ? command.spotId : undefined,
    payload: "payload" in command ? command.payload : {},
  });
  if (error) {
    const code = spotErrors.find((value): value is Exclude<SpotError, "SPOT_UNAVAILABLE"> => value === error.message);
    return { ok: false, error: code ?? "SPOT_UNAVAILABLE" };
  }
  for (const path of ["/comunidad", "/spots", "/cuenta/spots", "/staff/spots"]) revalidatePath(path);
  revalidatePath("/spots/[slug]", "page");
  return { ok: true, data: data as SpotWriteResult };
}
