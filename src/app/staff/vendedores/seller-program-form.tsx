"use client";

import { useState } from "react";
import { StaffSection } from "@/components/staff/staff-ui";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { focusRing } from "@/components/ui/styles";
import type { SellerProgram } from "@/lib/staff-panel/contract";
import { cn } from "@/lib/utils";

const nf = new Intl.NumberFormat("es-MX");

/** Simulado hasta BR-27: guardar solo actualiza la pantalla. */
export function SellerProgramForm({ initial }: { initial: SellerProgram }) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [confirmOff, setConfirmOff] = useState(false);
  const [status, setStatus] = useState("");
  const dirty = draft.enabled !== saved.enabled || draft.weeklyCapacity !== saved.weeklyCapacity || draft.invitesPerSeller !== saved.invitesPerSeller;
  const capacityError = draft.weeklyCapacity < 1 || draft.weeklyCapacity > 200 ? "Entre 1 y 200 por semana." : "";
  const invitesError = draft.invitesPerSeller < 0 || draft.invitesPerSeller > 20 ? "Entre 0 y 20 por vendedor." : "";

  const save = () => {
    if (capacityError || invitesError) return;
    if (saved.enabled && !draft.enabled && !confirmOff) return setConfirmOff(true);
    setSaved(draft); setConfirmOff(false); setStatus("Cambios guardados.");
  };
  const { invites } = saved;

  return (
    <div className="grid gap-10">
      {status ? <Notice role="status" tone="success" title={status} /> : null}

      <StaffSection title="Ajustes">
        <div className="grid max-w-2xl gap-6">
          <div className="flex items-start justify-between gap-6 rounded-[0.75rem] bg-tarjeta p-4">
            <div>
              <p id="programa-titulo" className="font-medium">Programa activo</p>
              <p className="mt-1 text-nota text-arena">{draft.enabled ? "Las cuentas nuevas solicitan acceso o usan una invitación." : "Cualquier cuenta puede enviar anuncios a revisión."}</p>
            </div>
            <button type="button" role="switch" aria-checked={draft.enabled} aria-labelledby="programa-titulo"
              onClick={() => { setDraft((d) => ({ ...d, enabled: !d.enabled })); setConfirmOff(false); setStatus(""); }}
              className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", draft.enabled ? "bg-acento" : "bg-linea-fuerte", focusRing)}>
              <span aria-hidden="true" className={cn("absolute top-1 left-1 size-5 rounded-full bg-noche transition-transform", draft.enabled && "translate-x-5")} />
            </button>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Cupo semanal" hint="Anuncios que se aprueban por semana." error={capacityError || undefined}>
              <Input type="number" inputMode="numeric" min={1} max={200} value={draft.weeklyCapacity}
                onChange={(e) => { setDraft((d) => ({ ...d, weeklyCapacity: Number(e.target.value) })); setStatus(""); }} />
            </Field>
            <Field label="Invitaciones por vendedor" hint="Se entregan al aprobar a un vendedor." error={invitesError || undefined}>
              <Input type="number" inputMode="numeric" min={0} max={20} value={draft.invitesPerSeller}
                onChange={(e) => { setDraft((d) => ({ ...d, invitesPerSeller: Number(e.target.value) })); setStatus(""); }} />
            </Field>
          </div>
          {confirmOff ? (
            <Notice tone="warning" title="¿Apagar el programa?" role="alert">
              Las solicitudes pendientes se quedan como están y cualquier cuenta podrá enviar anuncios. Las invitaciones vigentes siguen sirviendo si lo vuelves a activar.
            </Notice>
          ) : null}
          <div className="flex gap-3">
            <Button onClick={save} disabled={!dirty}>{confirmOff ? "Sí, apagar y guardar" : "Guardar cambios"}</Button>
            {dirty ? <Button variant="ghost" onClick={() => { setDraft(saved); setConfirmOff(false); }}>Descartar</Button> : null}
          </div>
        </div>
      </StaffSection>

      <StaffSection title="Invitaciones">
        <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-[1rem] bg-linea sm:max-w-2xl">
          {[["Emitidas", invites.issued], ["Canjeadas", invites.redeemed], ["Vencidas", invites.expired]].map(([label, value]) => (
            <div key={label} className="bg-carbon p-4">
              <dt className="text-nota text-arena">{label}</dt>
              <dd className="etiqueta mt-3 text-[1.75rem] leading-none">{nf.format(Number(value))}</dd>
            </div>
          ))}
        </dl>
      </StaffSection>

      <StaffSection title="Solicitudes" className="scroll-mt-24" aside={<span className="etiqueta text-meta text-tabaco">BR-24</span>}>
        <div id="solicitudes" className="text-nota text-arena">La revisión de solicitudes usa la lista de BR-24 y se conecta en la siguiente entrega.</div>
      </StaffSection>
    </div>
  );
}
