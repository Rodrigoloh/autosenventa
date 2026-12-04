import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env-server";

export const RECOVERY_PAGE = "/cuenta/nueva-contrasena";
const COOKIE = "drvn-password-recovery";
const VALID_SECONDS = 15 * 60;

type RecoveryClaims = { sub: string; session_id: string };

function toRecoveryClaims(claims: { sub?: unknown; session_id?: unknown } | undefined): RecoveryClaims | null {
  if (typeof claims?.sub !== "string" || typeof claims.session_id !== "string") return null;
  return { sub: claims.sub, session_id: claims.session_id };
}

function seal(claims: RecoveryClaims, expires: number) {
  return createHmac("sha256", getServerEnv().SUPABASE_SERVICE_ROLE_KEY)
    .update(JSON.stringify(["drvn/password-recovery/v1", claims.sub, claims.session_id, expires]))
    .digest("hex");
}

export async function grantPasswordRecovery(supabase: SupabaseClient, accessToken: string, secure: boolean) {
  const { data, error } = await supabase.auth.getClaims(accessToken);
  const claims = toRecoveryClaims(data?.claims);
  if (error || !claims) return false;

  const expiry = Math.floor(Date.now() / 1000) + VALID_SECONDS;
  (await cookies()).set(COOKIE, expiry + "." + seal(claims, expiry), {
    httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: VALID_SECONDS,
  });
  return true;
}

export async function hasPasswordRecovery(supabase: SupabaseClient) {
  const marker = (await cookies()).get(COOKIE)?.value;
  const match = marker?.match(/^(\d{10})\.([a-f0-9]{64})$/);
  if (!match) return false;
  const expiry = Number(match[1]);
  if (expiry <= Math.floor(Date.now() / 1000)) return false;

  const { data, error } = await supabase.auth.getClaims();
  const claims = toRecoveryClaims(data?.claims);
  if (error || !claims) return false;
  return timingSafeEqual(Buffer.from(seal(claims, expiry), "hex"), Buffer.from(match[2], "hex"));
}

export async function clearPasswordRecovery() {
  (await cookies()).delete(COOKIE);
}
