"use client";

import { useState } from "react";
import { focusRing } from "@/components/ui/styles";
import { MIN_STORY_LENGTH } from "@/lib/br28-draft";
import { armarHistoria } from "@/lib/captura/historia";
import { cn } from "@/lib/utils";
import { secondaryButton, SegmentedField, TextArea, TextField } from "./fields";
import type { WizardContext } from "./types";

const EXAMPLE = "Lo compré en 2016 a su segundo dueño, un médico de Puebla que lo usaba solo los fines de semana. Desde entonces lo manejo en carretera un par de veces al mes y duerme bajo techo. En 2021 le cambié la banda de distribución y la bomba de agua en agencia. Tiene un rayón en la puerta del copiloto que se ve en las fotos. Lo vendo porque nos mudamos y ya no tengo cochera.";

export function StepStory({ ctx }: { ctx: WizardContext }) {
  const { draft, set, errorFor } = ctx;
  const [example, setExample] = useState(false);
  // «Cómo lo usas» y «Qué le has hecho» solo alimentan el borrador; las demás respuestas son campos del anuncio.
  const [uso, setUso] = useState("");
  const [hecho, setHecho] = useState("");
  const [reemplazar, setReemplazar] = useState(false);
  const borrador = armarHistoria({ llegada: draft.ownershipHistory, duenos: draft.knownOwners, uso, hecho, venta: draft.saleReason });
  const armar = () => {
    if (draft.story.trim() && !reemplazar) { setReemplazar(true); return; }
    setReemplazar(false);
    set({ story: borrador });
    document.getElementById("campo-story")?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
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
        <div>
          <h2 id="propiedad" className="text-guia text-hueso">Historia guiada</h2>
          <p className="mt-1 text-nota text-arena">Cinco preguntas cortas. Con tus respuestas armo un borrador de tu historia que puedes cambiar.</p>
        </div>
        <TextArea field="ownershipHistory" label="¿Cómo llegó a ti?" rows={3} max={5000} value={draft.ownershipHistory} onChange={(ownershipHistory) => set({ ownershipHistory })}
          placeholder="Lo compré en 2018 a un amigo de Puebla." />
        <SegmentedField field="knownOwners" label="¿Cuántos dueños ha tenido?" value={draft.knownOwners} columns={3}
          onChange={(knownOwners) => set({ knownOwners })} options={[["1", "1"], ["2", "2"], ["3", "3"], ["4+", "4 o más"], ["unknown", "No sé"]] as const} />
        <TextField field="uso" label="¿Cómo lo usas?" value={uso} onChange={setUso} placeholder="Los fines de semana, en carretera." maxLength={300} />
        <TextField field="hecho" label="¿Qué le has hecho?" value={hecho} onChange={setHecho} placeholder="Afinación, llantas nuevas, pintura del cofre." maxLength={300} />
        <TextArea field="saleReason" label="¿Por qué lo vendes?" rows={2} max={2000} value={draft.saleReason} onChange={(saleReason) => set({ saleReason })} />
        <TextField field="ownedSince" label="¿Desde cuándo es tuyo?" type="month" value={draft.ownedSince} onChange={(ownedSince) => set({ ownedSince: ownedSince > maxMonth ? maxMonth : ownedSince })} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" onClick={armar} disabled={!borrador} className={cn(secondaryButton, "px-6 disabled:opacity-40")}>
            {reemplazar ? "Sí, reemplazar mi historia" : "Armar borrador"}
          </button>
          {reemplazar ? <button type="button" onClick={() => setReemplazar(false)} className={cn("min-h-11 text-nota text-arena", focusRing)}>Cancelar</button> : null}
          <p className="text-meta text-tabaco">{reemplazar ? "Tu historia actual se cambia por el borrador." : borrador ? `${borrador.length} de ${MIN_STORY_LENGTH} caracteres` : "Responde al menos una pregunta."}</p>
        </div>
      </section>
    </div>
  );
}
