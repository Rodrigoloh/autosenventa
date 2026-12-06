"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { updateSellerProgramSettings } from "@/app/staff/operations-actions";
import type { SellerInviteStats, SellerProgramSettings } from "@/app/staff/operations-contract";
import { StaffSection } from "@/components/staff/staff-ui";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

const nf = new Intl.NumberFormat("es-MX");

const between = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;

/** Ajustes del programa (BR-24) con `updateSellerProgramSettings` de BR-27. Los cambios valen para operaciones siguientes. */
export function SellerProgramForm({ initial, invites }: { initial: SellerProgramSettings; invites: SellerInviteStats | null }) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [confirmOff, setConfirmOff] = useState(false);
  const [status, setStatus] = useState("");
  const [failure, setFailure] = useState("");
  const [pending, startTransition] = useTransition();
  const dirty = (Object.keys(saved) as (keyof SellerProgramSettings)[]).some((key) => draft[key] !== saved[key]);
  const capacityError = between(draft.weeklyLimit, 1, 100_000) ? "" : "Entre 1 y 100,000 por semana.";
  const activeError = between(draft.activeListingLimit, 1, 1000) ? "" : "Entre 1 y 1,000 por cuenta.";
  const invitesError = between(draft.invitesPerSeller, 0, 50) ? "" : "Entre 0 y 50 por vendedor.";

  const save = () => {
    if (capacityError || activeError || invitesError) return;
    if (saved.enabled && !draft.enabled && !confirmOff) return setConfirmOff(true);
    startTransition(async () => {
      const result = await updateSellerProgramSettings(draft);
      if (!result.ok) { setFailure(result.code === "INVALID" ? "Revisa los valores marcados." : "No pudimos guardar. Intenta de nuevo."); return; }
      setSaved(result.data); setDraft(result.data); setConfirmOff(false); setFailure(""); setStatus("Cambios guardados.");
    });
  };
  const edit = (patch: Partial<SellerProgramSettings>) => { setDraft((d) => ({ ...d, ...patch })); setStatus(""); setFailure(""); };

  return (
    <div className="grid gap-10">
      {status ? <Notice role="status" tone="success" title={status} /> : null}
      {failure ? <Notice role="alert" tone="danger" title={failure} /> : null}

      <StaffSection title="Ajustes">
        <div className="grid max-w-2xl gap-6">
          <div className="flex items-start justify-between gap-6 rounded-[0.75rem] bg-tarjeta p-4">
            <div>
              <p id="programa-titulo" className="font-medium">Programa activo</p>
              <p className="mt-1 text-nota text-arena">{draft.enabled ? "Las cuentas nuevas solicitan acceso o usan una invitación." : "Cualquier cuenta puede enviar anuncios a revisión."}</p>
            </div>
            <button type="button" role="switch" aria-checked={draft.enabled} aria-labelledby="programa-titulo"
              onClick={() => { edit({ enabled: !draft.enabled }); setConfirmOff(false); }}
              className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", draft.enabled ? "bg-acento" : "bg-linea-fuerte", focusRing)}>
              <span aria-hidden="true" className={cn("absolute top-1 left-1 size-5 rounded-full bg-noche transition-transform", draft.enabled && "translate-x-5")} />
            </button>
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Cupo semanal" hint="Primeras publicaciones por semana, de lunes a domingo." error={capacityError || undefined}>
              <Input type="number" inputMode="numeric" min={1} max={100000} value={draft.weeklyLimit} onChange={(e) => edit({ weeklyLimit: Number(e.target.value) })} />
            </Field>
            <Field label="Anuncios activos por cuenta" hint="Cuántos puede tener publicados a la vez." error={activeError || undefined}>
              <Input type="number" inputMode="numeric" min={1} max={1000} value={draft.activeListingLimit} onChange={(e) => edit({ activeListingLimit: Number(e.target.value) })} />
            </Field>
            <Field label="Invitaciones por vendedor" hint="Se entregan al aprobar a un vendedor." error={invitesError || undefined}>
              <Input type="number" inputMode="numeric" min={0} max={50} value={draft.invitesPerSeller} onChange={(e) => edit({ invitesPerSeller: Number(e.target.value) })} />
            </Field>
          </div>
          {confirmOff ? (
            <Notice tone="warning" title="¿Apagar el programa?" role="alert">
              Las solicitudes pendientes se quedan como están y cualquier cuenta podrá enviar anuncios. Las invitaciones vigentes siguen sirviendo si lo vuelves a activar.
            </Notice>
          ) : null}
          <div className="flex gap-3">
            <Button onClick={save} disabled={!dirty || pending}>{pending ? "Guardando…" : confirmOff ? "Sí, apagar y guardar" : "Guardar cambios"}</Button>
            {dirty ? <Button variant="ghost" onClick={() => { setDraft(saved); setConfirmOff(false); }}>Descartar</Button> : null}
          </div>
        </div>
      </StaffSection>

      <StaffSection title="Invitaciones">
        {invites ? <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-[1rem] bg-linea sm:max-w-2xl">
          {[["Emitidas", invites.issued], ["Canjeadas", invites.redeemed], ["Vencidas", invites.expired]].map(([label, value]) => (
            <div key={label} className="bg-carbon p-4">
              <dt className="text-nota text-arena">{label}</dt>
              <dd className="etiqueta mt-3 text-[1.75rem] leading-none">{nf.format(Number(value))}</dd>
            </div>
          ))}
        </dl> : <p className="text-nota text-peligro">No pudimos cargar las invitaciones.</p>}
      </StaffSection>

      <StaffSection title="Solicitudes">
        <p className="text-nota text-arena">Las solicitudes pendientes se revisan en <Link href="/staff/solicitudes" className={cn("text-hueso underline underline-offset-4", focusRing)}>Solicitudes de vendedor</Link>.</p>
      </StaffSection>
    </div>
  );
}
