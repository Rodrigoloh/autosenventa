import { NextResponse, type NextRequest } from "next/server";
import { defaultPathForRole, safeInternalPath } from "@/lib/auth-policy";
import { createClient } from "@/lib/supabase/server";
import { NEXT_COOKIE } from "@/lib/auth-next";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/login?error=confirmation", request.url));

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/login?error=confirmation", request.url));
  const { data: authData } = await supabase.auth.getUser();
  const { data: profile } = authData.user
    ? await supabase.from("profiles").select("role").eq("id", authData.user.id).maybeSingle()
    : { data: null };
  const fallback = profile ? defaultPathForRole(profile.role) : "/cuenta";
  // `next` del link o, tras un registro (p. ej. desde una invitación), de la cookie que dejó signUp.
  const next = safeInternalPath(request.nextUrl.searchParams.get("next") ?? request.cookies.get(NEXT_COOKIE)?.value ?? null, fallback);
  const response = NextResponse.redirect(new URL(next, request.url));
  response.cookies.delete(NEXT_COOKIE);
  return response;
}
