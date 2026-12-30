import { NextResponse, type NextRequest } from "next/server";
import { defaultPathForRole, safeInternalPath } from "@/lib/auth-policy";
import { createClient } from "@/lib/supabase/server";
import { NEXT_COOKIE } from "@/lib/auth-next";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  // Confirmado en otro navegador (sin el verificador PKCE): el correo ya quedó confirmado, pero no hay sesión.
  // Se pide entrar conservando `next` (p. ej. la bienvenida de una invitación, que canjea al llegar).
  const requested = safeInternalPath(request.nextUrl.searchParams.get("next") ?? request.cookies.get(NEXT_COOKIE)?.value ?? null, "");
  const toLogin = () => NextResponse.redirect(new URL(`/login?error=confirmation${requested ? `&next=${encodeURIComponent(requested)}` : ""}`, request.url));
  if (!code) return toLogin();

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return toLogin();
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
