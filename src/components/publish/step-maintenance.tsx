"use client";

import { FileCheck, Paperclip, Plus, Wrench } from "lucide-react";
import { useId, useState } from "react";
import { focusRing } from "@/components/ui/styles";
import type { ServiceCard } from "@/lib/listing-completeness";
import { cn } from "@/lib/utils";
import { BottomSheet, FieldShell, NumberField, primaryButton, Segmented, SegmentedField, TextArea, TextField, YesNoField, secondaryButton } from "./fields";
import type { WizardContext } from "./types";

const newService = (): ServiceCard => ({ id: crypto.randomUUID(), date: "", mileage: null, unit: "km", description: "", hasProof: false, proofName: null });
const longDate = (value: string) => value
  ? new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`))
  : "Sin fecha";
const number = new Intl.NumberFormat("es-MX");

function ServiceSheet({ service, open, onClose, onSave }: { service: ServiceCard | null; open: boolean; onClose: () => void; onSave: (service: ServiceCard) => void }) {
  const [value, setValue] = useState<ServiceCard>(service ?? newService());
  const [tried, setTried] = useState(false);
  const fileId = useId();
  const today = new Date().toISOString().slice(0, 10);
  const patch = (next: Partial<ServiceCard>) => setValue((current) => ({ ...current, ...next }));
  const missing = !value.description.trim() ? "Describe qué se le hizo." : undefined;
  const save = () => {
    if (missing) { setTried(true); document.getElementById("campo-serviceDescription")?.querySelector("textarea")?.focus(); return; }
    onSave({ ...value, description: value.description.trim(), proofName: value.hasProof ? value.proofName : null });
  };
  return (
    <BottomSheet open={open} onOpenChange={(next) => { if (!next) onClose(); }} title={service ? "Editar servicio" : "Agregar servicio"}
      footer={<><button type="button" onClick={onClose} className={secondaryButton}>Cancelar</button><button type="button" onClick={save} className={primaryButton}>Guardar servicio</button></>}>
      <div className="space-y-5 pt-1">
        <TextField field="serviceDate" label="Fecha" type="date" value={value.date} onChange={(date) => patch({ date: date > today ? today : date })} />
        <NumberField field="serviceMileage" label="Kilometraje en ese momento" value={value.mileage} maxDigits={8} placeholder="0" onChange={(mileage) => patch({ mileage })}
          suffix={<Segmented compact label="Unidad" value={value.unit} onChange={(unit) => patch({ unit })} options={[["km", "km"], ["mi", "millas"]] as const} />} />
        <TextArea field="serviceDescription" label="Qué se le hizo" required max={200} rows={3} value={value.description} onChange={(description) => patch({ description })}
          placeholder="Por ejemplo: cambio de banda de distribución y bomba de agua" error={tried ? missing : undefined} />
        <YesNoField field="serviceProof" label="¿Tienes comprobante?" value={value.hasProof} onChange={(hasProof) => patch({ hasProof })} />
        {value.hasProof ? (
          <FieldShell field="serviceFile" label="Comprobante" help="Foto o PDF de la factura o la nota. Solo lo ve el equipo de DRVN.">
            <label htmlFor={fileId} className={cn(secondaryButton, "w-full cursor-pointer justify-start has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-hueso")}>
              {value.proofName ? <FileCheck className="size-5 text-exito" aria-hidden="true" /> : <Paperclip className="size-5" aria-hidden="true" />}
              <span className="min-w-0 truncate">{value.proofName ?? "Adjuntar archivo"}</span>
              <input id={fileId} type="file" accept="image/*,application/pdf" className="sr-only" onChange={(event) => patch({ proofName: event.target.files?.[0]?.name ?? value.proofName })} />
            </label>
          </FieldShell>
        ) : null}
      </div>
    </BottomSheet>
  );
}

export function StepMaintenance({ ctx }: { ctx: WizardContext }) {
  const { draft, set } = ctx;
  const [editing, setEditing] = useState<ServiceCard | "new" | null>(null);
  const services = [...draft.services].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const upsert = (service: ServiceCard) => {
    const exists = draft.services.some((item) => item.id === service.id);
    set({ services: exists ? draft.services.map((item) => item.id === service.id ? service : item) : [...draft.services, service] });
    setEditing(null);
  };
  return (
    <div className="space-y-7">
      <FieldShell field="services" label="Servicios" help="Afinaciones, clutch, banda, suspensión, llantas, pintura. Los servicios con fecha arman la bitácora del anuncio.">
        {services.length ? (
          <ul className="space-y-3" aria-label="Servicios agregados">
            {services.map((service) => (
              <li key={service.id} className="rounded-[0.875rem] border border-hueso/10 bg-tarjeta p-4">
                <p className="etiqueta text-meta text-arena">{longDate(service.date)}{service.mileage !== null ? ` · ${number.format(service.mileage)} ${service.unit === "mi" ? "millas" : "km"}` : ""}</p>
                <p className="mt-1.5 text-base text-hueso">{service.description}</p>
                {service.hasProof ? <p className="mt-2 flex items-center gap-1.5 text-nota text-exito"><FileCheck className="size-4" aria-hidden="true" />Con comprobante{service.proofName ? ` · ${service.proofName}` : ""}</p> : null}
                <div className="mt-2 -mb-2 flex gap-2">
                  <button type="button" onClick={() => setEditing(service)} className={cn("min-h-12 px-1 text-nota text-hueso underline underline-offset-4", focusRing)}>Editar</button>
                  <button type="button" onClick={() => set({ services: draft.services.filter((item) => item.id !== service.id) })} className={cn("min-h-12 px-3 text-nota text-peligro underline underline-offset-4", focusRing)}>Quitar</button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center gap-2 rounded-[0.875rem] border border-dashed border-punteado px-6 py-8 text-center">
            <Wrench className="size-6 text-arena" aria-hidden="true" />
            <p className="text-nota text-arena">Los compradores confían más en un auto con servicios registrados.</p>
          </div>
        )}
        <button type="button" onClick={() => setEditing("new")} className={cn(secondaryButton, "mt-3 w-full")}><Plus className="size-5" aria-hidden="true" />Agregar servicio</button>
      </FieldShell>

      <SegmentedField field="serviceHistoryLevel" label="¿Qué tan completo es el historial?" value={draft.serviceHistoryLevel === "unknown" ? "" : draft.serviceHistoryLevel}
        onChange={(serviceHistoryLevel) => set({ serviceHistoryLevel })} options={[["complete", "Completo"], ["partial", "Parcial"], ["none", "Sin historial"]] as const} columns={3} />
      <TextArea field="maintenanceNotes" label="Notas de mantenimiento" rows={4} max={5000} value={draft.maintenanceNotes} onChange={(maintenanceNotes) => set({ maintenanceNotes })}
        placeholder="Dónde le das servicio, qué está próximo a cambiarse." />

      {editing ? <ServiceSheet key={editing === "new" ? "nuevo" : editing.id} open service={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSave={upsert} /> : null}
    </div>
  );
}
