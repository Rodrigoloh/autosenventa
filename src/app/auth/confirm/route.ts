import { NextResponse, type NextRequest } from "next/server";
import { grantPasswordRecovery, RECOVERY_PAGE } from "@/lib/password-recovery";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const hash = params.get("token_hash");
  const bounce = (path: string) => NextResponse.redirect(new URL(path, request.url), {
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
  if (!hash || hash.length > 256 || params.get("type") !== "recovery" || params.get("next") !== RECOVERY_PAGE) {
    return bounce("/recuperar-password?error=link");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: hash, type: "recovery" });
  if (error || !data.session) return bounce("/recuperar-password?error=link");
  if (!(await grantPasswordRecovery(supabase, data.session.access_token, request.nextUrl.protocol === "https:"))) {
    return bounce("/recuperar-password?error=link");
  }
  return bounce(RECOVERY_PAGE);
}
