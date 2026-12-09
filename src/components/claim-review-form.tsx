"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { claimListingForReviewAction, type ClaimActionState } from "@/app/staff/anuncios/actions";

const initialState: ClaimActionState = { status: "idle" };
/** La barra fija de abajo envía este formulario con un botón `form`. */
export const CLAIM_FORM_ID = "tomar-revision";

export function ClaimReviewForm({ listingId }: { listingId: string }) {
  const [state, action] = useActionState(claimListingForReviewAction.bind(null, listingId), initialState);
  const router = useRouter();
  useEffect(() => { if (state.status !== "idle") router.refresh(); }, [router, state.status]);
  return <form id={CLAIM_FORM_ID} action={action} className="flex flex-col gap-3 sm:flex-row sm:items-center"><ClaimButton settled={state.status !== "idle"} /><p role={state.status === "error" ? "alert" : "status"} className={state.status === "error" ? "text-sm font-bold text-peligro" : "text-sm font-bold text-hueso"}>{state.message}</p></form>;
}

function ClaimButton({ settled }: { settled: boolean }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending || settled} className="inline-flex min-h-11 items-center justify-center bg-hueso px-5 py-3 text-sm font-bold text-noche hover:bg-hueso/90 disabled:cursor-wait disabled:opacity-60 rounded-full">{pending ? "Asignando…" : "Tomar revisión"}</button>;
}
