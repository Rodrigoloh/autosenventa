"use client";

import { Check, ImageIcon, Plus, X } from "lucide-react";
import { useState } from "react";
import { focusRing } from "@/components/ui/styles";
import { PART_CATEGORIES, PART_LABEL, type PartCard, type PartCategory } from "@/lib/listing-completeness";
import { VIDEO_TYPE_LABELS } from "@/lib/listing-labels";
import { cn } from "@/lib/utils";
import { BottomSheet, ChipsField, control, FieldShell, primaryButton, secondaryButton, SegmentedField, SelectField, TextArea, YesNoField } from "./fields";
import type { WizardContext, WizardPhoto } from "./types";

type Kind = "flaws" | "mods";
const COPY: Record<Kind, { add: string; edit: string; empty: string; placeholder: string }> = {
  flaws: { add: "Agregar problema", edit: "Editar problema", empty: "Describe qué tiene y, si puedes, agrega una foto.", placeholder: "Por ejemplo: el aire acondicionado enfría poco" },
  mods: { add: "Agregar modificación", edit: "Editar modificación", empty: "Describe qué cambió y si conservas las piezas originales.", placeholder: "Por ejemplo: escape de acero inoxidable, conservo el original" },
};

function PartSheet({ kind, card, photos, onClose, onSave }: { kind: Kind; card: PartCard | null; photos: WizardPhoto[]; onClose: () => void; onSave: (card: PartCard) => void }) {
  const [value, setValue] = useState<PartCard>(card ?? { id: crypto.randomUUID(), category: "other", description: "", photoId: null });
  const [tried, setTried] = useState(false);
  const missing = !value.description.trim() ? "Describe en una frase qué es." : undefined;
  const save = () => {
    if (missing) { setTried(true); document.getElementById("campo-partDescription")?.querySelector("textarea")?.focus(); return; }
    onSave({ ...value, description: value.description.trim() });
  };
  return (
    <BottomSheet open onOpenChange={(open) => { if (!open) onClose(); }} title={card ? COPY[kind].edit : COPY[kind].add}
      footer={<><button type="button" onClick={onClose} className={secondaryButton}>Cancelar</button><button type="button" onClick={save} className={primaryButton}>Guardar</button></>}>
      <div className="space-y-5 pt-1">
        <SelectField field="partCategory" label="Tipo" required value={value.category} onChange={(category) => setValue((current) => ({ ...current, category: (category || "other") as PartCategory }))}
          options={PART_CATEGORIES} placeholder="Elige el tipo" />
        <TextArea field="partDescription" label="Descripción" required max={500} rows={3} value={value.description} placeholder={COPY[kind].placeholder}
          onChange={(description) => setValue((current) => ({ ...current, description }))} error={tried ? missing : undefined} />
        <FieldShell field="partPhoto" label="Foto" help={photos.length ? "Elige una de las fotos que ya subiste." : "Cuando subas fotos en el paso 2 podrás elegir una aquí."}>
          {photos.length ? (
            <ul className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Foto del detalle">
              {photos.map((photo, index) => {
                const on = value.photoId === photo.id;
                return (
                  <li key={photo.id}>
                    <button type="button" role="radio" aria-checked={on} aria-label={`Foto ${index + 1}`} onClick={() => setValue((current) => ({ ...current, photoId: on ? null : photo.id }))}
                      className={cn("relative block aspect-square w-full overflow-hidden rounded-[0.5rem] bg-grafito", focusRing, on && "ring-2 ring-hueso ring-offset-2 ring-offset-carbon")}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {photo.url ? <img src={photo.url} alt="" className="size-full object-cover" /> : null}
                      {on ? <span className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-hueso text-noche"><Check className="size-3.5" aria-hidden="true" /></span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </FieldShell>
      </div>
    </BottomSheet>
  );
}

function PartCards({ ctx, kind }: { ctx: WizardContext; kind: Kind }) {
  const { draft, set, errorFor, photos } = ctx;
  const [editing, setEditing] = useState<PartCard | "new" | null>(null);
  const cards = draft[kind];
  const field = kind;
  const live = photos.filter((photo) => !photo.deletionPending);
  const save = (card: PartCard) => {
    const exists = cards.some((item) => item.id === card.id);
    set({ [kind]: exists ? cards.map((item) => item.id === card.id ? card : item) : [...cards, card] } as Partial<typeof draft>);
    setEditing(null);
  };
  return (
    <FieldShell field={field} label={kind === "flaws" ? "Problemas conocidos" : "Modificaciones"} required error={errorFor(field)} help={cards.length ? undefined : COPY[kind].empty}>
      {cards.length ? (
        <ul className="space-y-3">
          {cards.map((card) => {
            const photo = live.find((item) => item.id === card.photoId);
            return (
              <li key={card.id} className="flex gap-3 rounded-[0.875rem] border border-hueso/10 bg-tarjeta p-4">
                <div className="min-w-0 flex-1">
                  <p className="etiqueta flex items-center gap-2 text-meta text-arena"><span aria-hidden="true" className="size-1.5 rounded-full bg-acento" />{PART_LABEL[card.category]}</p>
                  <p className={cn("mt-1.5 text-base", card.description ? "text-hueso" : "text-peligro")}>{card.description || "Falta la descripción"}</p>
                  <div className="mt-2 -mb-2 flex gap-2">
                    <button type="button" onClick={() => setEditing(card)} className={cn("min-h-12 px-1 text-nota text-hueso underline underline-offset-4", focusRing)}>Editar</button>
                    <button type="button" onClick={() => set({ [kind]: cards.filter((item) => item.id !== card.id) } as Partial<typeof draft>)} className={cn("min-h-12 px-3 text-nota text-peligro underline underline-offset-4", focusRing)}>Quitar</button>
                  </div>
                </div>
                {photo?.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo.url} alt="" className="size-16 shrink-0 rounded-[0.5rem] object-cover" />
                ) : card.photoId ? <ImageIcon className="size-5 text-tabaco" aria-hidden="true" /> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      <button type="button" onClick={() => setEditing("new")} className={cn(secondaryButton, "mt-3 w-full", errorFor(field) && "border-peligro")}><Plus className="size-5" aria-hidden="true" />{COPY[kind].add}</button>
      {editing ? <PartSheet kind={kind} card={editing === "new" ? null : editing} photos={live} onClose={() => setEditing(null)} onSave={save} /> : null}
    </FieldShell>
  );
}

export function StepDetails({ ctx }: { ctx: WizardContext }) {
  const { draft, set, errorFor } = ctx;
  const videoTypes = Object.entries(VIDEO_TYPE_LABELS) as Array<[string, string]>;
  return (
    <div className="space-y-7">
      <section className="space-y-5" aria-label="Problemas conocidos">
        <YesNoField field="hasIssues" label="¿Tiene problemas conocidos?" required value={draft.hasIssues} onChange={(hasIssues) => set({ hasIssues })} error={errorFor("hasIssues")}
          help="Decirlo antes te ahorra visitas perdidas y regateos." />
        {draft.hasIssues ? <PartCards ctx={ctx} kind="flaws" /> : null}
      </section>
      <section className="space-y-5 border-t border-linea pt-7" aria-label="Modificaciones">
        <YesNoField field="hasMods" label="¿Tiene modificaciones?" required value={draft.hasMods} onChange={(hasMods) => set({ hasMods })} error={errorFor("hasMods")}
          help="Cualquier cambio respecto a como salió de fábrica: rines, escape, suspensión, motor, interior." />
        {draft.hasMods ? <PartCards ctx={ctx} kind="mods" /> : null}
      </section>
      <section className="space-y-5 border-t border-linea pt-7" aria-labelledby="mas-detalles">
        <h2 id="mas-detalles" className="text-guia text-hueso">Más detalles</h2>
        <SegmentedField field="originality" label="¿Qué tan original es?" value={draft.originality === "unknown" ? "" : draft.originality} columns={2}
          onChange={(originality) => set({ originality })}
          options={[["original", "Original"], ["mostly_original", "Casi original"], ["modified", "Modificado"], ["heavily_modified", "Muy modificado"]] as const} />
        <ChipsField field="equipment" label="Equipamiento" values={draft.equipment} onChange={(equipment) => set({ equipment })} placeholder="Por ejemplo: quemacocos"
          help="Lo que tiene de serie o agregado: asientos de piel, techo, sonido, faros." />
        <FieldShell field="videos" label="Videos" help="Enlaces de YouTube o Vimeo. Hasta 3. Un arranque en frío ayuda mucho.">
          <ul className="space-y-3">
            {draft.videos.map((video) => (
              <li key={video.id} className="grid gap-2 rounded-[0.875rem] border border-hueso/10 bg-tarjeta p-3">
                <div className="flex gap-2">
                  <select aria-label="Tipo de video" value={video.type} onChange={(event) => set({ videos: draft.videos.map((item) => item.id === video.id ? { ...item, type: event.target.value } : item) })} className={control}>
                    {videoTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <button type="button" aria-label="Quitar video" onClick={() => set({ videos: draft.videos.filter((item) => item.id !== video.id) })} className={cn("grid size-12 shrink-0 place-items-center rounded-full text-arena hover:text-hueso", focusRing)}><X className="size-5" aria-hidden="true" /></button>
                </div>
                <input type="url" inputMode="url" aria-label="Enlace del video" placeholder="https://youtu.be/…" value={video.url} enterKeyHint="done"
                  onChange={(event) => set({ videos: draft.videos.map((item) => item.id === video.id ? { ...item, url: event.target.value } : item) })} className={control} />
              </li>
            ))}
          </ul>
          {draft.videos.length < 3 ? (
            <button type="button" onClick={() => set({ videos: [...draft.videos, { id: crypto.randomUUID(), type: "cold_start", url: "" }] })} className={cn(secondaryButton, "mt-3 w-full")}>
              <Plus className="size-5" aria-hidden="true" />Agregar video
            </button>
          ) : null}
        </FieldShell>
      </section>
    </div>
  );
}
