"use client";

import { useMemo, useState } from "react";
import { inviteHref, inviteState, SELLER_ERROR_TEXT, type SellerError, type SellerInvite } from "@/lib/seller-access";
import { createMockSellerAccess, type MockSellerScenario } from "@/lib/seller-access-mock";

const date = (iso: string) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
const STATE_TEXT = { disponible: "Disponible", usada: "Usada", vencida: "Vencida" } as const;

function CopyLink({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const href = inviteHref(code, typeof window === "undefined" ? "" : window.location.origin);
  return (
    <span className="flex flex-wrap items-center gap-3">
      <code className="border bg-white px-2.5 py-1.5 text-sm">{href}</code>
      <button type="button" className="min-h-10 border px-4 text-sm font-semibold hover:border-stone-950" onClick={async () => {
        try { await navigator.clipboard.writeText(href); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
      }}>{copied ? "Copiado" : "Copiar enlace"}</button>
      <span className="sr-only" role="status">{copied ? "Enlace copiado" : ""}</span>
    </span>
  );
}

/**
 * Mis invitaciones: las vigentes traen su código y se pueden copiar en cualquier momento; también se
 * muestran las que ya se usaron y las que vencieron.
 */
export function MyInvites({ scenario, invites: initialInvites, allowance }: { scenario: MockSellerScenario; invites: SellerInvite[]; allowance: number }) {
  const adapter = useMemo(() => createMockSellerAccess(scenario), [scenario]);
  const [invites, setInvites] = useState(initialInvites);
  const [error, setError] = useState<SellerError | null>(null);
  const [busy, setBusy] = useState(false);
  const counts = invites.reduce((acc, invite) => ({ ...acc, [inviteState(invite)]: (acc[inviteState(invite)] ?? 0) + 1 }), {} as Record<string, number>);

  return (
    <div className="grid max-w-3xl gap-8">
      <dl className="grid grid-cols-3 gap-4 border-y py-5 text-sm">
        {(["disponible", "usada", "vencida"] as const).map((state) => (
          <div key={state}><dt className="text-stone-600">{STATE_TEXT[state]}s</dt><dd className="mt-1 text-2xl font-black">{counts[state] ?? 0}</dd></div>
        ))}
      </dl>
      <section aria-labelledby="generar-titulo" className="grid gap-4">
        <h2 id="generar-titulo" className="text-xl font-bold">Invitar a alguien</h2>
        <p className="text-stone-600">Puedes invitar a {allowance} {allowance === 1 ? "persona" : "personas"}. Comparte el enlace de una invitación vigente; cada una sirve una sola vez.</p>
        <div>
          <button type="button" disabled={busy} className="min-h-11 bg-stone-950 px-5 text-sm font-bold text-white hover:bg-accent disabled:opacity-50" onClick={async () => {
            setBusy(true); setError(null);
            const result = await adapter.issueSellerInvites();
            setBusy(false);
            if (!result.ok) { setError(result.code); return; }
            const issuedAt = new Date().toISOString();
            setInvites((current) => [...result.data.map((invite) => ({ id: invite.id, issuedAt, expiresAt: invite.expiresAt, redeemedAt: null, code: invite.code })), ...current]);
          }}>{busy ? "Generando…" : "Generar invitación"}</button>
        </div>
        {error ? <p role="alert" className="text-sm text-red-700">{SELLER_ERROR_TEXT[error]}</p> : null}
      </section>
      <section aria-labelledby="lista-titulo">
        <h2 id="lista-titulo" className="text-xl font-bold">Tus invitaciones</h2>
        {invites.length ? (
          <ul className="mt-4 divide-y border-y">
            {invites.map((invite) => {
              const state = inviteState(invite);
              return (
                <li key={invite.id} className="grid gap-2.5 py-3.5 text-sm">
                  <span className="flex flex-wrap items-center justify-between gap-3">
                    <span>Emitida el {date(invite.issuedAt)}{state === "usada" ? ` · usada el ${date(invite.redeemedAt!)}` : ` · vence el ${date(invite.expiresAt)}`}</span>
                    <span className={state === "disponible" ? "font-bold text-emerald-800" : "text-stone-500"}>{STATE_TEXT[state]}</span>
                  </span>
                  {state === "disponible" && invite.code ? <CopyLink code={invite.code} /> : null}
                </li>
              );
            })}
          </ul>
        ) : <p className="mt-4 text-stone-600">Todavía no has generado invitaciones.</p>}
      </section>
    </div>
  );
}
