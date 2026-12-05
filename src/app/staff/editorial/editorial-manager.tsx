"use client";

import { useState, useTransition } from "react";
import { StaffSection } from "@/components/staff/staff-ui";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { getEditorialAdminState, updateEditorial } from "@/app/editorial/actions";
import type { EditorialAdminCommand, EditorialAdminState, EditorialError, EditorialSchedule } from "@/app/editorial/contract";
import { nextWeekMx, toIsoMx } from "@/lib/staff-panel/editorial-period";
import { cn } from "@/lib/utils";

type Option = { id: string; label: string };

const ERRORS: Record<EditorialError, string> = {
  AUTH_REQUIRED: "Tu sesión terminó. Vuelve a entrar.",
  FORBIDDEN: "Tu cuenta no tiene permiso para editar la selección.",
  INVALID: "Revisa las fechas y los autos elegidos.",
  NOT_ELIGIBLE: "Uno de los autos ya no está publicado.",
  NOT_FOUND: "Esa programación ya no existe.",
  SCHEDULE_OVERLAP: "Ya hay una programación en esas fechas. Cancélala o elige otro periodo.",
  CONFLICT: "Alguien más cambió la selección. Recargamos la versión actual; revisa y vuelve a intentar.",
  UNKNOWN: "No pudimos guardar el cambio. Intenta de nuevo.",
};
const when = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" });
const range = (s: { startsAt: string; endsAt: string }) => `${when.format(new Date(s.startsAt))} – ${when.format(new Date(s.endsAt))}`;

export function EditorialManager({ initial, options }: { initial: EditorialAdminState; options: Option[] }) {
  const [state, setState] = useState(initial);
  const [now] = useState(() => Date.now());
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const label = new Map(options.map((o) => [o.id, o.label]));
  const name = (id: string) => label.get(id) ?? "Auto no publicado";

  const run = (command: EditorialAdminCommand, ok: string) => start(async () => {
    const result = await updateEditorial(command, state.revision);
    if (result.ok) { setState(result.data); setMessage({ tone: "success", text: ok }); return; }
    if (result.code === "CONFLICT") { const fresh = await getEditorialAdminState(); if (fresh.ok) setState(fresh.data); }
    setMessage({ tone: "danger", text: ERRORS[result.code] });
  });

  const { weekly, premium } = state.selection;
  const upcoming = state.schedules.filter((s) => !s.cancelledAt && Date.parse(s.endsAt) > now)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

  return (
    <div className="grid gap-10">
      {message ? <Notice role={message.tone === "danger" ? "alert" : "status"} tone={message.tone} title={message.text} /> : null}

      <StaffSection title="En la home ahora" aside={<span className="etiqueta text-meta text-tabaco">Revisión {state.revision}</span>}>
        <dl className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-[0.75rem] bg-tarjeta p-4">
            <dt className="etiqueta text-meta text-tabaco">Auto de la semana · {weekly?.source === "manual" ? "Editorial" : "Automático"}</dt>
            <dd className="mt-2 text-nota">{weekly ? <>{name(weekly.listing.id)}<span className="block text-arena">{range(weekly)}</span></> : "Sin auto elegible"}</dd>
          </div>
          <div className="rounded-[0.75rem] bg-tarjeta p-4">
            <dt className="etiqueta text-meta text-tabaco">Premium · {premium.length}/4</dt>
            <dd className="mt-2 grid gap-1 text-nota">{premium.length ? premium.map((p) => (
              <span key={p.listing.id}>{name(p.listing.id)} <span className="etiqueta text-meta text-tabaco">{p.source === "manual" ? "Editorial" : "Auto"}</span></span>
            )) : "Sin autos premium"}</dd>
          </div>
        </dl>
      </StaffSection>

      <div className="grid gap-10 xl:grid-cols-2">
        <WeeklyForm options={options} pending={pending} onSubmit={(c) => run(c, "Auto de la semana programado.")} />
        <PremiumForm options={options} pending={pending} onSubmit={(c) => run(c, "Premium programados.")} />
      </div>

      <StaffSection title="Programado">
        {upcoming.length ? (
          <ul className="grid gap-2">{upcoming.map((s) => (
            <ScheduleRow key={s.id} schedule={s} name={name} pending={pending} onCancel={() => run({ type: "cancel", scheduleId: s.id }, "Programación cancelada.")} />
          ))}</ul>
        ) : <p className="text-nota text-arena">Nada programado. La home usa la selección automática.</p>}
      </StaffSection>
    </div>
  );
}

function ScheduleRow({ schedule: s, name, pending, onCancel }: { schedule: EditorialSchedule; name: (id: string) => string; pending: boolean; onCancel: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[0.75rem] bg-tarjeta p-4">
      <div className="min-w-0">
        <p className="etiqueta text-meta text-tabaco">{s.kind === "weekly" ? "Auto de la semana" : "Premium"} · {range(s)}</p>
        <p className="mt-1 truncate text-nota">{s.listingIds.map(name).join(", ")}</p>
        {s.quote ? <p className="mt-1 truncate text-nota text-arena">«{s.quote}»</p> : null}
      </div>
      {confirm
        ? <div className="flex gap-2"><Button variant="ghost" onClick={() => setConfirm(false)}>No</Button><Button variant="danger" pending={pending} onClick={onCancel}>Cancelar programación</Button></div>
        : <Button variant="secondary" onClick={() => setConfirm(true)}>Cancelar</Button>}
    </li>
  );
}

function Period({ value, onChange }: { value: { startsAt: string; endsAt: string }; onChange: (v: { startsAt: string; endsAt: string }) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Empieza (hora de CDMX)"><Input type="datetime-local" value={value.startsAt} onChange={(e) => onChange({ ...value, startsAt: e.target.value })} /></Field>
      <Field label="Termina (hora de CDMX)"><Input type="datetime-local" value={value.endsAt} onChange={(e) => onChange({ ...value, endsAt: e.target.value })} /></Field>
    </div>
  );
}

function periodOrError(p: { startsAt: string; endsAt: string }) {
  const startsAt = toIsoMx(p.startsAt), endsAt = toIsoMx(p.endsAt);
  if (!startsAt || !endsAt) return "Completa las dos fechas.";
  if (Date.parse(endsAt) <= Date.parse(startsAt)) return "La fecha de fin debe ser posterior al inicio.";
  return { startsAt, endsAt };
}

function WeeklyForm({ options, pending, onSubmit }: { options: Option[]; pending: boolean; onSubmit: (c: EditorialAdminCommand) => void }) {
  const [listingId, setListingId] = useState("");
  const [quote, setQuote] = useState("");
  const [period, setPeriod] = useState(() => nextWeekMx());
  const [error, setError] = useState("");
  return (
    <StaffSection title="Auto de la semana">
      <form className="grid gap-5" onSubmit={(e) => {
        e.preventDefault();
        const p = periodOrError(period);
        if (!listingId) return setError("Elige un auto.");
        if (typeof p === "string") return setError(p);
        setError(""); onSubmit({ type: "scheduleWeekly", listingId, period: p, quote: quote.trim() || null });
      }}>
        <Field label="Auto"><Select value={listingId} onChange={(e) => setListingId(e.target.value)}>
          <option value="">Elige un auto publicado</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </Select></Field>
        <Period value={period} onChange={setPeriod} />
        <Field label="Cita (opcional)" hint={`${quote.length}/180 · Palabras del vendedor, sin inventar.`}>
          <Textarea value={quote} maxLength={180} onChange={(e) => setQuote(e.target.value)} className="min-h-20" />
        </Field>
        {error ? <p role="alert" className="text-nota text-peligro">{error}</p> : null}
        <Button type="submit" pending={pending} pendingLabel="Guardando…" className="justify-self-start">Programar</Button>
      </form>
    </StaffSection>
  );
}

function PremiumForm({ options, pending, onSubmit }: { options: Option[]; pending: boolean; onSubmit: (c: EditorialAdminCommand) => void }) {
  const [ids, setIds] = useState<string[]>([]);
  const [period, setPeriod] = useState(() => nextWeekMx());
  const [error, setError] = useState("");
  const toggle = (id: string) => setIds((list) => (list.includes(id) ? list.filter((x) => x !== id) : list.length < 4 ? [...list, id] : list));
  return (
    <StaffSection title="Premium" aside={<span className="etiqueta text-meta text-tabaco">{ids.length}/4</span>}>
      <form className="grid gap-5" onSubmit={(e) => {
        e.preventDefault();
        const p = periodOrError(period);
        if (!ids.length) return setError("Elige al menos un auto.");
        if (typeof p === "string") return setError(p);
        setError(""); onSubmit({ type: "schedulePremium", listingIds: ids, period: p });
      }}>
        <fieldset className="grid gap-1.5">
          <legend className="mb-1.5 text-cuerpo font-medium">Autos (hasta cuatro)</legend>
          <div className="grid max-h-60 gap-1 overflow-y-auto overscroll-contain rounded-foto border border-linea p-1.5">
            {options.map((o) => {
              const on = ids.includes(o.id);
              return (
                <label key={o.id} className={cn("flex min-h-10 cursor-pointer items-center gap-3 rounded-[0.5rem] px-2.5 text-nota hover:bg-tarjeta", on && "bg-tarjeta")}>
                  <input type="checkbox" checked={on} disabled={!on && ids.length >= 4} onChange={() => toggle(o.id)} className="size-4 accent-acento" />
                  {o.label}
                </label>
              );
            })}
          </div>
        </fieldset>
        <Period value={period} onChange={setPeriod} />
        {error ? <p role="alert" className="text-nota text-peligro">{error}</p> : null}
        <Button type="submit" pending={pending} pendingLabel="Guardando…" className="justify-self-start">Programar premium</Button>
      </form>
    </StaffSection>
  );
}
