"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ProfileActionResult } from "@/lib/public-profile-contract";

export async function requestEmailChange(email: string): Promise<ProfileActionResult> {
  const parsed = z.email().max(254).safeParse(typeof email === "string" ? email.trim() : email);
  if (!parsed.success) return { ok: false, error: "INVALID" };
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return { ok: false, error: "AUTH_REQUIRED" };
  if (user.email?.toLowerCase() === parsed.data.toLowerCase()) return { ok: false, error: "INVALID" };
  const { error } = await client.auth.updateUser({ email: parsed.data });
  if (!error) return { ok: true };
  if (error.status === 429) return { ok: false, error: "RATE_LIMITED" };
  if (error.status === 400 || error.status === 422) return { ok: false, error: "INVALID" };
  return { ok: false, error: "UNKNOWN" };
}
