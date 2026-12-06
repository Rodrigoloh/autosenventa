"use client";

import { Check } from "lucide-react";
import { ATTESTATIONS } from "@/lib/listing-completeness";
import { DOCUMENT_TYPE_LABELS } from "@/lib/listing-labels";
import { MEXICAN_STATES } from "@/lib/mexican-states";
import { cn } from "@/lib/utils";
import { FieldShell, SegmentedField, SelectField, TextField } from "./fields";
import type { WizardContext } from "./types";

export function StepDocuments({ ctx }: { ctx: WizardContext }) {
  const { draft, set, errorFor } = ctx;
  const error = errorFor("attestations");
  return (
    <div className="space-y-7">
      <section className="space-y-5" aria-labelledby="situacion-legal">
        <div>
          <h2 id="situacion-legal" className="text-guia text-hueso">Situación legal</h2>
          <p className="mt-1 text-nota text-arena">No subas documentos aquí. Solo cuéntanos qué tienes; el equipo puede pedírtelos en la revisión.</p>
        </div>
        <SelectField field="documentType" label="Factura" value={draft.documentType} onChange={(documentType) => set({ documentType })}
          options={Object.entries(DOCUMENT_TYPE_LABELS)} placeholder="Elige el tipo de factura" />
        <SegmentedField field="origin" label="Origen" value={draft.origin} onChange={(origin) => set({ origin })} columns={3}
          options={[["nacional", "Nacional"], ["importado", "Importado"], ["fronterizo", "Fronterizo"]] as const} />
        <SelectField field="plates" label="¿Dónde está emplacado?" value={draft.plates} onChange={(plates) => set({ plates })}
          options={[["sin-placas", "Sin placas"], ...MEXICAN_STATES.map((state) => [state, state] as const)]} placeholder="Elige el estado" />
        <SegmentedField field="taxes" label="Tenencias" value={draft.taxes === "unknown" ? "" : draft.taxes} onChange={(taxes) => set({ taxes })} columns={3}
          options={[["yes", "Al corriente"], ["no", "Con adeudo"], ["not_applicable", "No aplica"]] as const} />
        <SegmentedField field="verification" label="Verificación vehicular" value={draft.verification} onChange={(verification) => set({ verification })} columns={3}
          options={[["yes", "Vigente"], ["no", "No vigente"], ["not_applicable", "No aplica"]] as const} />
        <SegmentedField field="circulationCard" label="Tarjeta de circulación" value={draft.circulationCard} onChange={(circulationCard) => set({ circulationCard })} columns={3}
          options={[["yes", "Sí"], ["no", "No"], ["not_applicable", "No aplica"]] as const} />
        <SegmentedField field="insurance" label="Seguro vigente" value={draft.insurance} onChange={(insurance) => set({ insurance })} columns={3}
          options={[["yes", "Sí"], ["no", "No"], ["not_applicable", "No aplica"]] as const} />
        <SegmentedField field="keys" label="Llaves" value={draft.keys} onChange={(keys) => set({ keys })} columns={3} options={[["1", "1"], ["2", "2"], ["3+", "3 o más"]] as const} />
        <TextField field="vin" label="Número de serie (NIV)" value={draft.vin} maxLength={17} autoComplete="off" onChange={(vin) => set({ vin: vin.toUpperCase().replace(/[^A-Z0-9]/g, "") })}
          help={draft.vin && draft.vin.length !== 17 ? `Tiene ${draft.vin.length} de 17 caracteres.` : "17 caracteres. En el anuncio solo se ven los últimos 6."} />
      </section>

      <FieldShell as="fieldset" field="attestations" label="Declaraciones" required error={error}>
        <div className="space-y-2.5">
          {ATTESTATIONS.map(([key, label]) => {
            const on = draft.attestations[key];
            return (
              <label key={key} className={cn("flex min-h-14 cursor-pointer items-start gap-3 rounded-[0.875rem] border px-4 py-3.5 text-base has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-hueso",
                on ? "border-hueso/40 bg-hueso/6" : error ? "border-peligro bg-peligro-suave/40" : "border-borde-control bg-campo")}>
                <input type="checkbox" className="peer sr-only" checked={on} onChange={(event) => set({ attestations: { ...draft.attestations, [key]: event.target.checked } })}
                  aria-invalid={error && !on ? true : undefined} />
                <span aria-hidden="true" className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-[0.375rem] border", on ? "border-hueso bg-hueso text-noche" : "border-borde-control")}>
                  {on ? <Check className="size-4" /> : null}
                </span>
                <span className="text-hueso">{label}</span>
              </label>
            );
          })}
        </div>
      </FieldShell>
    </div>
  );
}
