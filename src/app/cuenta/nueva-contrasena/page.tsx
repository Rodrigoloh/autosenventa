import { redirect } from "next/navigation";
import { hasPasswordRecovery } from "@/lib/password-recovery";
import { createClient } from "@/lib/supabase/server";
import { updateRecoveryPassword } from "./actions";

export default async function RecoveryPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (!(await hasPasswordRecovery(await createClient()))) redirect("/recuperar-password?error=link");
  const { error } = await searchParams;
  return (
    <section className="cromo-privado mx-auto w-full max-w-md flex-1 px-5 py-20">
      <h1 className="text-4xl titulo">Nueva contraseña</h1>
      {error === "invalid" ? <p role="alert" className="mt-4 text-sm text-peligro">Usa al menos ocho caracteres.</p> : null}
      {error === "update" ? <p role="alert" className="mt-4 text-sm text-peligro">No pudimos guardar la contraseña. Inténtalo de nuevo.</p> : null}
      <form action={updateRecoveryPassword} className="mt-10 space-y-5">
        <label className="block text-sm font-semibold">
          Contraseña
          <input name="password" type="password" required minLength={8} autoComplete="new-password" className="mt-2 h-12 w-full border bg-campo px-3 font-normal" />
        </label>
        <button type="submit" className="h-12 w-full rounded-full bg-hueso px-5 text-sm font-bold text-noche hover:bg-hueso/90">Guardar contraseña</button>
      </form>
    </section>
  );
}
