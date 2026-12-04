"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { clearPasswordRecovery, hasPasswordRecovery, RECOVERY_PAGE } from "@/lib/password-recovery";
import { createClient } from "@/lib/supabase/server";

export async function updateRecoveryPassword(formData: FormData) {
  const supabase = await createClient();
  if (!(await hasPasswordRecovery(supabase))) redirect("/recuperar-password?error=link");

  const parsed = z.string().min(8).safeParse(formData.get("password"));
  if (!parsed.success) redirect(RECOVERY_PAGE + "?error=invalid");
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) redirect(RECOVERY_PAGE + "?error=update");

  await clearPasswordRecovery();
  redirect("/cuenta");
}
