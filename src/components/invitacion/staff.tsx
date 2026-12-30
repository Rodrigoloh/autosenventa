"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Check, Copy, MessageCircle, Send } from "lucide-react";
import { issueInvite, manageInvite, nextInviteNumber, searchExampleListings, setInviteExample } from "@/app/invitacion/actions";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Field, Input, Select } from "@/components/ui/field";
import { focusRing } from "@/components/ui/styles";
import { formatMxn } from "@/lib/listing-display";
import { cn } from "@/lib/utils";
import {
  INVITE_DAYS, TYPE_LABEL, formatInviteDate, inviteMessage, messengerHref, typeWithNumber, whatsappHref,
  type InviteCard, type InviteRow, type InviteStatus, type InviteType, type IssuedInvite,
} from "@/lib/invitacion";

const TYPES: InviteType[] = ["seller_founder", "staff_founder", "seller"];
const ERRORS: Record<string, string> = {
  FOUNDER_LIMIT_REACHED: "Ya no quedan números de esta serie.",
  NUMBER_UNAVAILABLE: "Ese número ya se asignó a otra invitación. Crea una nueva.",
  CONFLICT: "Esta invitación ya se aceptó o se revocó.",
  FORBIDDEN: "No tienes permiso para esto.",
  INVALID: "Revisa los datos.",
};
const errorText = (code: string) => ERRORS[code] ?? "Algo falló. Intenta de nuevo.";
const small = "min-h-9 px-3 py-1 text-nota";

/** Botón que copia un texto y confirma. */
export function CopyButton({ text, label = "Copiar mensaje", className, variant = "primary" }: { text: string; label?: string; className?: string; variant?: "primary" | "secondary" }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button type="button" variant={variant} className={className} onClick={async () => {
      await navigator.clipboard.writeText(text).catch(() => undefined);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }}>
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} {copied ? "Copiado" : label}
    </Button>
  );
}

/** El mensaje y sus botones. Solo existe al crear o reenviar: el código no se vuelve a mostrar. */
export function InviteShare({ issued, name, carLabel, messenger, phone, origin }: {
  issued: IssuedInvite; name: string | null; carLabel: string | null; messenger: string | null; phone: string | null; origin: string;
}) {
  const message = inviteMessage({ type: issued.type, founderNumber: issued.founderNumber, name, carLabel, link: `${origin}${issued.link}`, expiresAt: issued.expiresAt });
  return (
    <section aria-label="Mensaje de invitación" data-mensaje={issued.id} className="grid gap-4 rounded-[0.875rem] border border-linea bg-carbon p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-mono text-nota text-acento">{issued.folio ?? TYPE_LABEL[issued.type]}</p>
        <p className="etiqueta text-meta text-tabaco">Vence el {formatInviteDate(issued.expiresAt)}</p>
      </div>
      <p data-texto-mensaje className="text-nota whitespace-pre-line text-hueso">{message}</p>
      <div className="flex flex-wrap gap-2">
        <CopyButton text={message} />
        {messenger ? <a href={messengerHref(messenger)} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "secondary" })}><MessageCircle aria-hidden="true" /> Abrir Messenger</a> : null}
        {phone ? <a href={whatsappHref(phone, message)} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "secondary" })}><Send aria-hidden="true" /> WhatsApp</a> : null}
      </div>
    </section>
  );
}

/** Staff → Programa de vendedores → «Nueva invitación». «Equipo fundador» solo para superadmin. */
export function NewInviteForm({ superadmin, origin }: { superadmin: boolean; origin: string }) {
  const router = useRouter();
  const [type, setType] = useState<InviteType | null>(null);
  const [next, setNext] = useState<{ type: InviteType; text: string } | null>(null);
  const [name, setName] = useState("");
  const [car, setCar] = useState("");
  const [days, setDays] = useState<(typeof INVITE_DAYS)[number]>(14);
  const [messenger, setMessenger] = useState("");
  const [phone, setPhone] = useState("");
  const [issued, setIssued] = useState<{ invite: IssuedInvite; name: string; car: string | null; messenger: string | null; phone: string | null } | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const types = TYPES.filter((option) => option !== "staff_founder" || superadmin);

  useEffect(() => {
    if (!type) return;
    let live = true;
    nextInviteNumber(type).then((result) => {
      if (live) setNext({ type, text: result.ok ? typeWithNumber(type, result.data.founderNumber) : errorText(result.code) });
    });
    return () => { live = false; };
  }, [type, issued]);
  const assigned = type && next?.type === type ? next.text : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      <form className="grid gap-5" onSubmit={(event) => {
        event.preventDefault();
        if (!type) return;
        setError("");
        start(async () => {
          const carLabel = type === "staff_founder" ? null : car.trim() || null;
          const result = await issueInvite({ type, name, car: carLabel ?? undefined, days, messenger, phone });
          if (!result.ok) { setError(errorText(result.code)); return; }
          setIssued({ invite: result.data, name: name.trim(), car: carLabel, messenger: messenger.trim() || null, phone: phone.trim() || null });
          setName(""); setCar(""); setMessenger(""); setPhone(""); setDays(14);
          router.refresh();
        });
      }}>
        <fieldset className="grid gap-2">
          <legend className="text-cuerpo font-medium">Tipo de invitación</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {types.map((option) => (
              <label key={option} className={cn("flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 text-nota whitespace-nowrap has-focus-visible:outline-2 has-focus-visible:outline-acento",
                type === option ? "border-acento bg-acento/8 text-hueso" : "border-linea-fuerte text-arena hover:border-hueso/40")}>
                <input type="radio" name="tipo" value={option} checked={type === option} onChange={() => { setType(option); setIssued(null); }} className="accent-[var(--color-acento)]" />
                {TYPE_LABEL[option]}
              </label>
            ))}
          </div>
          {type ? <p role="status" className="text-nota text-arena">Se le asignará: <strong data-asignado className="font-medium text-acento">{assigned ?? "…"}</strong></p> : null}
        </fieldset>
        {type ? (
          <>
            <Field label="Nombre" required><Input name="nombre" value={name} required maxLength={80} onChange={(event) => setName(event.target.value)} placeholder="Andrés" /></Field>
            {type !== "staff_founder"
              ? <Field label="Auto" hint="Como lo diría él: «Porsche 924», «E30 touring». Hasta 40 caracteres."><Input name="auto" value={car} maxLength={40} onChange={(event) => setCar(event.target.value)} /></Field>
              : null}
            <Field label="Vencimiento">
              <Select name="vencimiento" value={days} onChange={(event) => setDays(Number(event.target.value) as (typeof INVITE_DAYS)[number])}>
                {INVITE_DAYS.map((value) => <option key={value} value={value}>{value} días</option>)}
              </Select>
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Messenger" hint="Opcional. Link de su perfil."><Input name="messenger" value={messenger} maxLength={200} onChange={(event) => setMessenger(event.target.value)} placeholder="m.me/andres.r" /></Field>
              <Field label="Teléfono" hint="Opcional. Para WhatsApp."><Input name="telefono" type="tel" value={phone} maxLength={30} onChange={(event) => setPhone(event.target.value)} placeholder="+52 55 1234 5678" /></Field>
            </div>
            {error ? <p role="alert" className="text-nota text-peligro">{error}</p> : null}
            <Button type="submit" variant="primary" disabled={!name.trim() || pending}>{pending ? "Creando…" : "Crear invitación"}</Button>
          </>
        ) : null}
      </form>
      {issued ? <InviteShare issued={issued.invite} name={issued.name} carLabel={issued.car} messenger={issued.messenger} phone={issued.phone} origin={origin} /> : null}
    </div>
  );
}

const STATUS_TONE: Record<InviteStatus, string> = {
  enviada: "text-arena", abierta: "text-aviso", aceptada: "text-exito", vencida: "text-tabaco", revocada: "text-peligro", "Pidió otra": "text-acento",
};
const shortDate = (iso: string | null) => (iso ? new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "America/Mexico_City" }).format(new Date(iso)) : "—");
const lastChange = (row: InviteRow) => row.revokedAt ?? row.acceptedAt ?? row.openedAt ?? row.issuedAt;

/** Lista de invitaciones. «Reenviar» vuelve a generar el mensaje con sus botones; «Revocar» solo sin canjear. */
export function InviteList({ rows, origin }: { rows: InviteRow[]; origin: string }) {
  const router = useRouter();
  const [shared, setShared] = useState<Record<string, IssuedInvite>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const act = (row: InviteRow, action: "resend" | "revoke") => start(async () => {
    const result = await manageInvite(row.id, action);
    if (!result.ok) { setErrors((current) => ({ ...current, [row.id]: errorText(result.code) })); return; }
    setErrors((current) => ({ ...current, [row.id]: "" }));
    const reissued = result.data;
    if (action === "resend" && reissued) setShared((current) => ({ ...current, [row.id]: reissued }));
    router.refresh();
  });
  if (!rows.length) return <p className="text-nota text-arena">Todavía no hay invitaciones.</p>;

  return (
    <ul className="grid gap-3 lg:gap-0">
      {rows.map((row) => {
        const resendable = row.status !== "aceptada" && row.status !== "revocada";
        return (
          <li key={row.id} data-invitacion-id={row.id} data-estado={row.status}
            className="grid gap-3 rounded-[0.875rem] border border-linea bg-carbon p-4 lg:grid-cols-[5rem_minmax(0,1fr)_minmax(0,1fr)_6rem_minmax(0,1.4fr)_auto] lg:items-center lg:gap-4 lg:rounded-none lg:border-x-0 lg:border-t-0 lg:bg-transparent lg:px-0">
            <p className="font-mono text-nota text-acento">{row.folio ?? "—"}</p>
            <div className="min-w-0">
              <p className="truncate text-cuerpo">{row.inviteeName ?? "Sin nombre"}</p>
              <p className="text-nota text-arena">{TYPE_LABEL[row.type]}</p>
            </div>
            <p className="truncate text-nota text-arena">{row.carLabel ?? "—"}</p>
            <p className={cn("text-nota first-letter:uppercase", STATUS_TONE[row.status])}>{row.status}</p>
            <p className="etiqueta text-meta text-tabaco">Enviada {shortDate(row.issuedAt)} · Cambio {shortDate(lastChange(row))} · Vence {shortDate(row.expiresAt)}</p>
            <div className="flex flex-wrap gap-1.5">
              {resendable ? <Button variant="secondary" className={small} disabled={pending} onClick={() => act(row, "resend")}>Reenviar</Button> : null}
              {row.status === "enviada" || row.status === "abierta" || row.status === "Pidió otra" ? <Button variant="ghost" className={cn(small, "text-peligro")} disabled={pending} onClick={() => act(row, "revoke")}>Revocar</Button> : null}
            </div>
            {errors[row.id] ? <p role="alert" className="text-nota text-peligro lg:col-span-6">{errors[row.id]}</p> : null}
            {shared[row.id] ? (
              <div className="lg:col-span-6">
                <InviteShare issued={shared[row.id]} name={row.inviteeName} carLabel={row.carLabel} messenger={row.messengerUrl} phone={row.phone} origin={origin} />
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Anuncio de ejemplo de la landing (set_invite_example_listing): solo publicados, buscados por folio o título. */
export function ExampleListingPicker({ current }: { current: InviteCard | null }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<InviteCard[]>([]);
  const [chosen, setChosen] = useState<InviteCard | null>(current);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      searchExampleListings(query).then((items) => { if (live) setResults(items); });
    }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [query]);
  const pick = (card: InviteCard | null) => start(async () => {
    const result = await setInviteExample(card?.id ?? null);
    if (!result.ok) { setMessage(result.code === "INVALID_LISTING" ? "Ese anuncio no puede ser el ejemplo: no está publicado o es de prueba." : errorText(result.code)); return; }
    setChosen(card);
    setMessage(card ? `Ejemplo: ${card.folio ?? ""} ${card.title}` : "Sin anuncio de ejemplo: la sección no aparece en la invitación.");
  });

  return (
    <div className="grid gap-4">
      <p data-ejemplo-actual={chosen?.id ?? ""} className="text-cuerpo">
        <span className="text-arena">Ejemplo actual: </span>
        {chosen ? <><span className="font-mono text-nota text-acento">{chosen.folio ?? ""}</span> {chosen.title}</> : "ninguno"}
      </p>
      <Field label="Buscar anuncio publicado" hint="Por folio («DRVN-1042» o «1042») o por título.">
        <Input type="search" name="ejemplo" value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" />
      </Field>
      {results.length ? (
        <ul aria-label="Anuncios publicados" className="grid divide-y divide-linea border-y border-linea">
          {results.map((card) => (
            <li key={card.id}>
              <button type="button" disabled={pending} onClick={() => pick(card)} aria-pressed={chosen?.id === card.id}
                className={cn("flex w-full items-center justify-between gap-4 py-3 text-left hover:text-hueso", focusRing, chosen?.id === card.id ? "text-acento" : "text-arena")}>
                <span className="min-w-0"><span className="font-mono text-nota">{card.folio}</span> <span className="text-cuerpo text-hueso">{card.title}</span></span>
                <span className="shrink-0 text-nota">{card.priceMxn ? formatMxn(card.priceMxn) : ""}{card.city ? ` · ${card.city}` : ""}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : query.trim().length >= 2 ? <p className="text-nota text-arena">Sin anuncios publicados con ese folio o título.</p> : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" className={small} disabled={pending} onClick={() => pick(null)}>Quitar ejemplo</Button>
        {message ? <p role="status" className="text-nota text-arena">{message}</p> : null}
      </div>
    </div>
  );
}
