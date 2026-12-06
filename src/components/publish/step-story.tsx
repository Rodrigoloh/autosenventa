"use client";

import { useState } from "react";
import { focusRing } from "@/components/ui/styles";
import { MIN_STORY_LENGTH } from "@/lib/listing-completeness";
import { cn } from "@/lib/utils";
import { SegmentedField, TextArea, TextField } from "./fields";
import type { WizardContext } from "./types";

const EXAMPLE = "Lo compré en 2016 a su segundo dueño, un médico de Puebla que lo usaba solo los fines de semana. Desde entonces lo manejo en carretera un par de veces al mes y duerme bajo techo. En 2021 le cambié la banda de distribución y la bomba de agua en agencia. Tiene un rayón en la puerta del copiloto que se ve en las fotos. Lo vendo porque nos mudamos y ya no tengo cochera.";

export function StepStory({ ctx }: { ctx: WizardContext }) {
  const { draft, set, errorFor } = ctx;
  const [example, setExample] = useState(false);
  const maxMonth = new Date().toISOString().slice(0, 7);
  return (
    <div className="space-y-7">
      <TextArea field="story" label="Su historia" required min={MIN_STORY_LENGTH} rows={7} value={draft.story} onChange={(story) => set({ story })}
        error={errorFor("story")} placeholder="Cómo llegó a ti, cómo lo usas, qué le has hecho y qué debe saber quien lo compre."
        help="Escríbela como se la contarías a un amigo. Es lo primero que se lee del anuncio." />
      <div className="rounded-[0.875rem] border border-hueso/10 bg-tarjeta">
        <button type="button" aria-expanded={example} onClick={() => setExample((open) => !open)} className={cn("flex min-h-12 w-full items-center justify-between px-4 text-left text-nota text-hueso", focusRing)}>
          {example ? "Ocultar el ejemplo" : "Ver un ejemplo"}<span aria-hidden="true" className="text-arena">{example ? "−" : "+"}</span>
        </button>
        {example ? <p className="acento-serif border-t border-linea px-4 py-4 text-guia leading-relaxed text-arena">«{EXAMPLE}»</p> : null}
      </div>

      <section className="space-y-5 border-t border-linea pt-7" aria-labelledby="propiedad">
        <h2 id="propiedad" className="text-guia text-hueso">Propiedad</h2>
        <TextField field="ownedSince" label="¿Desde cuándo es tuyo?" type="month" value={draft.ownedSince} onChange={(ownedSince) => set({ ownedSince: ownedSince > maxMonth ? maxMonth : ownedSince })} />
        <SegmentedField field="knownOwners" label="¿Cuántos dueños ha tenido?" value={draft.knownOwners} columns={3}
          onChange={(knownOwners) => set({ knownOwners })} options={[["1", "1"], ["2", "2"], ["3", "3"], ["4+", "4 o más"], ["unknown", "No sé"]] as const} />
        <TextArea field="ownershipHistory" label="Cómo llegó a ti" rows={4} max={5000} value={draft.ownershipHistory} onChange={(ownershipHistory) => set({ ownershipHistory })}
          placeholder="A quién se lo compraste, dónde ha vivido, quién lo cuidó." />
        <TextArea field="saleReason" label="Por qué lo vendes" rows={3} max={2000} value={draft.saleReason} onChange={(saleReason) => set({ saleReason })} />
      </section>
    </div>
  );
}
