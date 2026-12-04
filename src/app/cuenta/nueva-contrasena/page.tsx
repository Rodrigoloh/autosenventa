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
    <section className="mx-auto w-full max-w-md flex-1 px-5 py-20">
      <h1 className="text-4xl font-black tracking-tight">Nueva contraseña</h1>
      {error === "invalid" ? <p role="alert">Usa al menos ocho caracteres.</p> : null}
      {error === "update" ? <p role="alert">No pudimos guardar la contraseña. Inténtalo de nuevo.</p> : null}
      <form action={updateRecoveryPassword} className="mt-10 space-y-5">
        <label className="block text-sm font-semibold">
          Contraseña
          <input name="password" type="password" required minLength={8} autoComplete="new-password" className="mt-2 h-12 w-full border bg-white px-3 font-normal" />
        </label>
        <button type="submit" className="h-12 w-full bg-stone-950 px-5 text-sm font-bold text-white hover:bg-accent">Guardar contraseña</button>
      </form>
    </section>
  );
}
