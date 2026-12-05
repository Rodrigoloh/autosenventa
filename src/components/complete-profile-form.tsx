"use client";

import { useActionState } from "react";
import { setMyUsernameAction, type UsernameActionState } from "@/app/cuenta/profile-actions";
import { UsernameField } from "@/components/username-field";

const initialState: UsernameActionState = { status: "idle" };

export function CompleteProfileForm() {
  const [state, action, pending] = useActionState(setMyUsernameAction, initialState);
  return (
    <section id="completar-perfil" className="mt-10 border-2 border-hueso/12 bg-transparent p-6">
      <h2 className="text-2xl titulo">Completar perfil</h2>
      <p className="mt-2 text-sm text-arena">Elige tu username público. No podrás cambiarlo después.</p>
      <form action={action} className="mt-5 max-w-lg space-y-3">
        <UsernameField id="profile-username" placeholder="username" />
        <button disabled={pending} className="h-12 bg-hueso px-5 text-sm font-bold text-noche disabled:opacity-50 rounded-full">{pending ? "Guardando…" : "Establecer username"}</button>
      </form>
      <p role={state.status === "error" ? "alert" : "status"} className="mt-3 text-sm font-semibold">{state.message}</p>
    </section>
  );
}
