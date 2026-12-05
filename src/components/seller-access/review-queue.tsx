"use client";
/* eslint-disable @next/next/no-img-element -- URL firmada de 5 minutos del bucket privado */

import { useMemo, useState } from "react";
import { SELLER_ERROR_TEXT, type SellerApplication, type SellerError } from "@/lib/seller-access";
import { createMockSellerAccess, type MockSellerScenario } from "@/lib/seller-access-mock";

const date = (iso: string) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** Cola de staff: solicitudes pendientes con foto y datos. Rechazar pide motivo. */
export function ReviewQueue({ scenario, items }: { scenario: MockSellerScenario; items: SellerApplication[] }) {
  const adapter = useMemo(() => createMockSellerAccess(scenario), [scenario]);
  const [done, setDone] = useState<Record<string, "approved" | "rejected">>({});
  if (!items.length) return <p className="border-y py-10 text-arena">No hay solicitudes pendientes.</p>;
  return (
    <ul className="grid gap-5">
      {items.map((item) => <ApplicationCard key={item.id} item={item} decided={done[item.id]} onDecide={async (decision, reason) => {
        const result = await adapter.reviewSellerApplication(item.id, decision, reason);
        if (result.ok) setDone((current) => ({ ...current, [item.id]: decision }));
        return result.ok ? null : result.code;
      }} />)}
    </ul>
  );
}

function ApplicationCard({ item, decided, onDecide }: {
  item: SellerApplication; decided?: "approved" | "rejected";
  onDecide: (decision: "approved" | "rejected", reason: string) => Promise<SellerError | null>;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<SellerError | "REASON" | null>(null);
  const [busy, setBusy] = useState(false);
  const decide = async (decision: "approved" | "rejected") => {
    if (decision === "rejected" && !reason.trim()) { setError("REASON"); return; }
    setBusy(true); setError(null);
    setError(await onDecide(decision, reason));
    setBusy(false);
  };

  return (
    <li className="grid gap-5 border p-5 md:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="aspect-[4/3] overflow-hidden bg-linea">
        {item.photoUrl ? <img src={item.photoUrl} alt={`Foto enviada: ${item.brand} ${item.model}`} className="size-full object-cover" /> : <span className="grid size-full place-items-center text-xs text-tabaco">Sin foto disponible</span>}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-tabaco">{item.username ? `@${item.username}` : "Sin usuario"} · {date(item.submittedAt)}</p>
        <h3 className="mt-1 text-2xl titulo">{item.year} {item.brand} {item.model}</h3>
        <p className="text-sm text-arena">{item.city}</p>
        <p className="mt-3 max-w-[65ch] whitespace-pre-wrap [overflow-wrap:anywhere]">{item.description}</p>
        {decided ? (
          <p role="status" className={`mt-4 text-sm font-bold ${decided === "approved" ? "text-hueso" : "text-peligro"}`}>{decided === "approved" ? "Aprobada" : "Rechazada"}</p>
        ) : (
          <div className="mt-5 grid gap-3">
            {rejecting ? (
              <label className="block text-sm font-semibold">
                Motivo del rechazo (lo verá quien solicitó)
                <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={2} maxLength={500} className="mt-2 w-full border bg-campo px-3 py-2 font-normal" />
              </label>
            ) : null}
            <div className="flex flex-wrap gap-3">
              {!rejecting ? <button type="button" disabled={busy} onClick={() => decide("approved")} className="min-h-11 bg-hueso px-5 text-sm font-bold text-noche hover:bg-hueso/90 disabled:opacity-50 rounded-full">Aprobar</button> : null}
              {rejecting
                ? <>
                  <button type="button" disabled={busy} onClick={() => decide("rejected")} className="min-h-11 px-5 text-sm font-bold text-peligro disabled:opacity-50 underline-offset-4 hover:underline">Confirmar rechazo</button>
                  <button type="button" onClick={() => { setRejecting(false); setError(null); }} className="min-h-11 px-5 text-sm font-semibold underline-offset-4 hover:underline">Cancelar</button>
                </>
                : <button type="button" disabled={busy} onClick={() => setRejecting(true)} className="min-h-11 px-5 text-sm font-semibold underline-offset-4 hover:underline">Rechazar</button>}
            </div>
            {error ? <p role="alert" className="text-sm text-peligro">{error === "REASON" ? "Escribe el motivo del rechazo." : SELLER_ERROR_TEXT[error]}</p> : null}
          </div>
        )}
      </div>
    </li>
  );
}
