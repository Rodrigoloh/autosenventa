"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { decideListingReviewAction, type ReviewDecisionState } from "@/app/staff/anuncios/actions";

const initialState: ReviewDecisionState = { status: "idle" };

export function ReviewDecisionForm({ listingId, returnView }: { listingId: string; returnView: string }) {
  const [state, action, pending] = useActionState(decideListingReviewAction.bind(null, listingId), initialState);
  const router = useRouter();
  useEffect(() => { if (state.status === "success") router.refresh(); }, [router, state.status]);
  const off = pending || state.status === "success";
  // `id` fijo: la barra de acciones de abajo envía este mismo formulario (botones con `form`).
  return (
    <section id="decision" className="mt-8 rounded-[1rem] border border-linea bg-tarjeta p-5">
      <h2 className="titulo text-2xl text-hueso">Decisión de revisión</h2>
      <form id={DECISION_FORM_ID} action={action} className="mt-5">
        <input type="hidden" name="return_view" value={returnView} />
        <label className="block text-sm font-bold text-hueso">Mensaje para el propietario
          <textarea name="message" rows={4} className="mt-2 w-full rounded-[0.75rem] border border-borde-control bg-campo p-3 font-normal text-hueso placeholder:text-arena" placeholder="Obligatorio para pedir cambios o rechazar (mínimo 20 caracteres)." />
        </label>
        <div className="mt-4 flex flex-wrap gap-3"><DecisionButtons disabled={off} /></div>
        <p role={state.status === "error" ? "alert" : "status"} className={state.status === "error" ? "mt-3 text-sm font-bold text-peligro" : "mt-3 text-sm font-bold text-hueso"}>{state.message}</p>
      </form>
    </section>
  );
}

export const DECISION_FORM_ID = "decision-revision";

/** Aprobar / Pedir cambios / Rechazar. Con `form`, envían el formulario de decisión desde fuera (barra fija). */
export function DecisionButtons({ disabled, form }: { disabled?: boolean; form?: string }) {
  return (
    <>
      <button form={form} name="decision" value="approved" disabled={disabled} className="min-h-11 rounded-full bg-hueso px-5 text-sm font-bold text-noche hover:bg-hueso/90 disabled:opacity-50">Aprobar y publicar</button>
      <button form={form} name="decision" value="changes_requested" disabled={disabled} className="min-h-11 rounded-full border border-hueso/40 px-5 text-sm font-bold text-hueso hover:border-hueso disabled:opacity-50">Pedir cambios</button>
      <button form={form} name="decision" value="rejected" disabled={disabled} className="min-h-11 rounded-full border border-peligro/60 px-5 text-sm font-bold text-peligro hover:border-peligro disabled:opacity-50">Rechazar</button>
    </>
  );
}
