"use client";

import { useState } from "react";
import { Copy, MessageCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Field, Input } from "@/components/ui/field";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
import {
  KIND_LABEL, formatInviteDate, inviteFolio, inviteMessage, kindWithNumber, whatsappHref,
  type InviteKind, type InviteStatus, type InviteView,
} from "@/lib/invitacion";

const KINDS: InviteKind[] = ["vendedor_fundador", "equipo_fundador", "vendedor"];

/**
 * Staff → Programa de vendedores → «Nueva invitación». Primero el tipo; «Equipo fundador» solo para superadmin.
 * `nextNumber` simula la función de Codex que reserva el siguiente número por tipo.
 */
export function NewInviteForm({ superadmin, nextNumber, origin, initial }: {
  superadmin: boolean;
  nextNumber: Record<InviteKind, number | null>;
  origin: string;
  initial?: { kind: InviteKind; name: string; car: string; messenger: string; phone: string; created: boolean };
}) {
  const [kind, setKind] = useState<InviteKind | null>(initial?.kind ?? null);
  const [name, setName] = useState(initial?.name ?? "");
  const [car, setCar] = useState(initial?.car ?? "");
  const [days, setDays] = useState(14);
  const [messenger, setMessenger] = useState(initial?.messenger ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [created, setCreated] = useState(initial?.created ?? false);
  const kinds = KINDS.filter((option) => option !== "equipo_fundador" || superadmin);
  const number = kind ? nextNumber[kind] : null;
  const expiresAt = new Date(Date.UTC(2027, 0, 13, 18)).toISOString(); // Simulado: hoy + días.
  const invite: InviteView | null = kind ? { kind, number, name: name || "…", car: kind === "equipo_fundador" ? null : car || null, link: `${origin}/invitacion/K7QM-29XD`, expiresAt } : null;
  const message = invite ? inviteMessage(invite) : "";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); setCreated(true); }}>
        <fieldset className="grid gap-2">
          <legend className="text-cuerpo font-medium">Tipo de invitación</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {kinds.map((option) => (
              <label key={option} className={cn("flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 text-nota whitespace-nowrap", focusRing,
                kind === option ? "border-acento bg-acento/8 text-hueso" : "border-linea-fuerte text-arena hover:border-hueso/40")}>
                <input type="radio" name="tipo" value={option} checked={kind === option} onChange={() => { setKind(option); setCreated(false); }} className="accent-[var(--color-acento)]" />
                {KIND_LABEL[option]}
              </label>
            ))}
          </div>
          {kind ? <p className="text-nota text-arena">Se le asignará: <strong className="font-medium text-acento">{kindWithNumber(kind, number)}</strong></p> : null}
        </fieldset>
        {kind ? (
          <>
            <Field label="Nombre" required><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Andrés" /></Field>
            {kind !== "equipo_fundador"
              ? <Field label="Auto" hint="Como lo diría él: «Porsche 924», «E30 touring»."><Input value={car} onChange={(event) => setCar(event.target.value)} /></Field>
              : null}
            <Field label="Vencimiento" hint={`Vence el ${formatInviteDate(expiresAt)}.`}>
              <Input type="number" min={1} max={90} value={days} onChange={(event) => setDays(Number(event.target.value))} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Messenger" hint="Opcional. Link o usuario."><Input value={messenger} onChange={(event) => setMessenger(event.target.value)} placeholder="m.me/andres.r" /></Field>
              <Field label="Teléfono" hint="Opcional. Para WhatsApp."><Input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+52 55 1234 5678" /></Field>
            </div>
            <Button type="submit" variant="primary" disabled={!name}>Crear invitación</Button>
          </>
        ) : null}
      </form>

      {created && invite ? (
        <section aria-label="Invitación creada" className="grid gap-4 rounded-[0.875rem] border border-linea bg-carbon p-5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-mono text-nota text-acento">{inviteFolio(invite.kind, invite.number)}</p>
            <p className="etiqueta text-meta text-tabaco">Vence el {formatInviteDate(invite.expiresAt)}</p>
          </div>
          <p className="text-nota whitespace-pre-line text-hueso">{message}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary"><Copy aria-hidden="true" /> Copiar mensaje</Button>
            {messenger ? <a href={`https://${messenger.replace(/^https?:\/\//, "")}`} className={buttonVariants({ variant: "secondary" })}><MessageCircle aria-hidden="true" /> Abrir Messenger</a> : null}
            {phone ? <a href={whatsappHref(phone, message)} className={buttonVariants({ variant: "secondary" })}><Send aria-hidden="true" /> WhatsApp</a> : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export type InviteRow = { id: string; kind: InviteKind; number: number | null; name: string; car: string | null; status: InviteStatus; sentAt: string; updatedAt: string; expiresAt: string };

const STATUS_TONE: Record<InviteStatus, string> = {
  enviada: "text-arena", abierta: "text-aviso", aceptada: "text-exito", vencida: "text-tabaco", revocada: "text-peligro",
};
const small = "min-h-9 px-3 py-1 text-nota";
const date = (iso: string) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "America/Mexico_City" }).format(new Date(iso));

/** Lista de invitaciones. Escritorio: tabla. Móvil: una tarjeta por invitación. */
export function InviteList({ rows }: { rows: InviteRow[] }) {
  const actions = (row: InviteRow) => (
    <div className="flex flex-wrap gap-1.5">
      <Button variant="secondary" className={small}><Copy aria-hidden="true" /> Copiar mensaje</Button>
      {row.status === "vencida" || row.status === "enviada" || row.status === "abierta" ? <Button variant="ghost" className={small}>Reenviar</Button> : null}
      {row.status === "enviada" || row.status === "abierta" ? <Button variant="ghost" className={cn(small, "text-peligro")}>Revocar</Button> : null}
    </div>
  );
  return (
    <>
      <table className="hidden w-full text-left text-nota lg:table">
        <thead className="etiqueta text-meta text-tabaco">
          <tr className="border-b border-linea">
            {["Folio", "Tipo", "Nombre", "Auto", "Estado", "Enviada", "Último cambio", "Vence", ""].map((head) => <th key={head} className="py-3 pr-4 font-normal">{head}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-linea align-middle">
              <td className="py-3 pr-4 font-mono text-acento">{inviteFolio(row.kind, row.number)}</td>
              <td className="py-3 pr-4 text-arena">{KIND_LABEL[row.kind]}</td>
              <td className="py-3 pr-4">{row.name}</td>
              <td className="py-3 pr-4 text-arena">{row.car ?? "—"}</td>
              <td className={cn("py-3 pr-4 capitalize", STATUS_TONE[row.status])}>{row.status}</td>
              <td className="py-3 pr-4 text-arena tabular-nums">{date(row.sentAt)}</td>
              <td className="py-3 pr-4 text-arena tabular-nums">{date(row.updatedAt)}</td>
              <td className="py-3 pr-4 text-arena tabular-nums">{date(row.expiresAt)}</td>
              <td className="py-3">{actions(row)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="grid gap-3 lg:hidden">
        {rows.map((row) => (
          <li key={row.id} className="grid gap-3 rounded-[0.875rem] border border-linea bg-carbon p-4">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-mono text-nota text-acento">{inviteFolio(row.kind, row.number)} <span className="font-sans text-arena">· {KIND_LABEL[row.kind]}</span></p>
              <p className={cn("text-nota capitalize", STATUS_TONE[row.status])}>{row.status}</p>
            </div>
            <div>
              <p className="text-cuerpo">{row.name}</p>
              <p className="text-nota text-arena">{row.car ?? "—"}</p>
            </div>
            <p className="etiqueta text-meta text-tabaco">Enviada {date(row.sentAt)} · Vence {date(row.expiresAt)}</p>
            {actions(row)}
          </li>
        ))}
      </ul>
    </>
  );
}
