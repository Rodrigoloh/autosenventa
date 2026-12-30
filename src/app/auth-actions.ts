"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { NEXT_COOKIE } from "@/lib/auth-next";
import { createClient } from "@/lib/supabase/server";
import { getPublicEnv } from "@/lib/env";
import {
  credentialsSchema,
  emailSchema,
  normalizeUsername,
  registrationSchema,
  USERNAME_MESSAGES,
  usernameSchema,
  usernameValidationCode,
  usernameValidationMessage,
} from "@/lib/auth-validation";
import { defaultPathForRole, safeInternalPath } from "@/lib/auth-policy";
import { getViewer } from "@/lib/auth";
import { allowSellerProgramSignup } from "@/lib/seller-signup-rate";
import { clearPasswordRecovery, RECOVERY_PAGE } from "@/lib/password-recovery";

export async function signIn(formData: FormData) {
  const parsed = credentialsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/login?error=invalid");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) redirect("/login?error=credentials");
  const viewer = await getViewer();
  const fallback = viewer ? defaultPathForRole(viewer.role) : "/cuenta";
  redirect(safeInternalPath(formData.get("next")?.toString() ?? null, fallback));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  await clearPasswordRecovery();
  redirect("/login?signedOut=1");
}

export async function signUp(formData: FormData) {
  const input = Object.fromEntries(formData);
  const rawUsername = typeof input.username === "string" ? input.username : "";
  // `next` (p. ej. /invitacion/<código>/bienvenida) sobrevive a los errores y viaja en el link de confirmación.
  const next = safeInternalPath(formData.get("next")?.toString() ?? null, "");
  const back = (error: string) => `/registro?error=${error}${next ? `&next=${encodeURIComponent(next)}` : ""}`;
  const usernameCode = usernameValidationCode(rawUsername);
  if (usernameCode) redirect(back(usernameCode));
  const parsed = registrationSchema.safeParse(input);
  if (!parsed.success) redirect(back("invalid"));
  const supabase = await createClient();
  const availability = await supabase.rpc("is_username_available", { candidate: parsed.data.username });
  if (!availability.error && availability.data !== true) redirect(back("occupied"));
  const env = getPublicEnv();
  if (!(await allowSellerProgramSignup())) redirect(back("signup"));
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${env.NEXT_PUBLIC_SITE_URL}/auth/callback`,
      data: { username: parsed.data.username },
    },
  });
  // Regreso tras confirmar el correo. Supabase solo acepta URLs de regreso exactas (additional_redirect_urls), así que
  // `next` no viaja en emailRedirectTo: queda en una cookie que /auth/callback lee.
  // TODO(BR-36): con un patrón `/auth/callback**` permitido en Auth, mandar también `?next=` en emailRedirectTo.
  if (!error && next) (await cookies()).set(NEXT_COOKIE, next, { httpOnly: true, sameSite: "lax", secure: env.NEXT_PUBLIC_SITE_URL.startsWith("https:"), maxAge: 7 * 86_400, path: "/" });
  if (error) {
    const retry = await supabase.rpc("is_username_available", { candidate: parsed.data.username });
    redirect(!retry.error && retry.data !== true ? back("occupied") : back("signup"));
  }
  redirect(`/login?registered=1${next ? `&next=${encodeURIComponent(next)}` : ""}`);
}

export async function checkUsernameAvailabilityAction(value: string) {
  const normalized = normalizeUsername(value);
  const validationMessage = usernameValidationMessage(normalized);
  if (validationMessage) return { available: false, message: validationMessage, normalized };
  const parsed = usernameSchema.safeParse(normalized);
  if (!parsed.success) return { available: false, message: parsed.error.issues[0]?.message ?? USERNAME_MESSAGES.characters, normalized };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("is_username_available", { candidate: parsed.data });
  if (error) return { available: false, message: "No pudimos comprobar la disponibilidad.", normalized };
  return data === true
    ? { available: true, message: "Username disponible.", normalized }
    : { available: false, message: USERNAME_MESSAGES.occupied, normalized };
}

export async function resetPassword(formData: FormData) {
  const parsed = emailSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/recuperar-password?error=invalid");
  const supabase = await createClient();
  const env = getPublicEnv();
  const previewHost = process.env.VERCEL_ENV === "preview" ? process.env.VERCEL_URL : undefined;
  const siteUrl = previewHost ? `https://${previewHost}` : env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl}/auth/confirm?next=${RECOVERY_PAGE}`,
  });
  redirect("/recuperar-password?sent=1");
}
