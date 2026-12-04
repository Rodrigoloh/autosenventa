import "server-only";

import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { headers } from "next/headers";
import { getServerEnv } from "@/lib/env-server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function allowSellerProgramSignup() {
  const requestHeaders = await headers();
  const address = requestHeaders.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const key = address && isIP(address) ? address : "unavailable";
  const hash = createHmac("sha256", getServerEnv().SUPABASE_SERVICE_ROLE_KEY).update(key).digest("hex");
  const { data, error } = await createAdminClient().rpc("consume_seller_signup_rate", { target_hash: hash });
  return !error && data === true;
}
