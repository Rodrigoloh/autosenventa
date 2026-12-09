import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";

const tokenPattern = /^[a-zA-Z0-9_-]{32,256}$/;
const headers = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "private, no-store",
  "Content-Security-Policy": "default-src 'none'; form-action 'self'; frame-ancestors 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

function page(title: string, content: string, status = 200) {
  return new Response(`<!doctype html><html lang="es-MX"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><main><h1>${title}</h1>${content}</main></html>`, { status, headers });
}

function invalid() {
  return page("Enlace inválido o vencido", "<p>Solicita un enlace nuevo desde tu cuenta de DRVN.</p>", 400);
}

export function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token_hash");
  if (!token || !tokenPattern.test(token) || request.nextUrl.searchParams.get("type") !== "email_change") return invalid();
  return page("Confirma el cambio de correo", `<form method="post" action="/auth/confirm-email"><input type="hidden" name="token_hash" value="${token}"><button type="submit">Confirmar cambio de correo</button></form>`);
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  // Browsers can omit Origin on a same-origin form protected by Referrer-Policy.
  const sameOrigin = origin === request.nextUrl.origin ||
    ((origin === "null" || origin === null) && request.headers.get("sec-fetch-site") === "same-origin");
  if (!sameOrigin ||
      !request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) return invalid();
  const form = await request.formData();
  const token = form.get("token_hash");
  if (typeof token !== "string" || !tokenPattern.test(token)) return invalid();

  const env = getPublicEnv();
  const client = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await client.auth.verifyOtp({ token_hash: token, type: "email_change" });
  if (error) return invalid();
  if (!data.session) return page("Primera confirmación recibida", "<p>Abre el enlace en el otro correo para completar el cambio.</p>");
  return page("Correo actualizado", '<p>Desde ahora puedes entrar con la dirección nueva.</p><p><a href="/login">Ir a iniciar sesión</a></p>');
}
