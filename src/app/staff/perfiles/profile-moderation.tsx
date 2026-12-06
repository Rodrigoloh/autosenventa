"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { moderateProfileField } from "@/app/public-profile/actions";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/dialog";
import { focusRing } from "@/components/ui/styles";
import type { ProfileModerationItem } from "@/app/staff/operations-contract";
import { cn } from "@/lib/utils";

const FIELD = { avatar: "Foto", cover: "Portada", bio: "Bio" } as const;
const ERRORS: Record<string, string> = {
  INVALID: "Revisa el motivo.", NOT_FOUND: "Ese perfil ya no existe.", FORBIDDEN: "Tu cuenta no puede moderar perfiles.",
  AUTH_REQUIRED: "Tu sesión terminó. Vuelve a entrar.", UNKNOWN: "No pudimos aplicar el cambio. Intenta de nuevo.",
};
const when = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" });
type ProfileReport = ProfileModerationItem;
const keyOf = (r: ProfileReport) => `${r.username}:${r.field}`;

/** Campos de perfiles (BR-27 `listProfileModeration`); ocultar y restaurar usan `moderateProfileField` de BR-25. */
export function ProfileModeration({ initial }: { initial: ProfileReport[] }) {
  const [reports, setReports] = useState(initial);
  const [target, setTarget] = useState<ProfileReport | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pending, start] = useTransition();
  const hide = target ? !target.hidden : true;

  const submit = () => start(async () => {
    if (!target) return;
    if (reason.trim().length < 10) return setError("Escribe un motivo de al menos 10 caracteres.");
    const result = await moderateProfileField(target.username, target.field, hide, reason.trim());
    if (!result.ok) return setError(ERRORS[result.error] ?? ERRORS.UNKNOWN);
    setReports((list) => list.map((r) => (keyOf(r) === keyOf(target) ? { ...r, hidden: hide, reason: reason.trim(), moderatedAt: new Date().toISOString() } : r)));
    setStatus(`${FIELD[target.field]} de @${target.username} ${hide ? "oculta" : "restaurada"}.`);
    setTarget(null);
  });

  if (!reports.length) return <p className="text-nota text-arena">No hay campos de perfil en esta vista.</p>;
  return (
    <>
      <p role="status" className={cn("text-nota text-exito", !status && "sr-only")}>{status}</p>
      <ul className="grid gap-2">
        {reports.map((r) => (
          <li key={keyOf(r)} className="grid gap-3 rounded-[0.75rem] bg-tarjeta p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
            {r.field !== "bio" ? (
              r.imageUrl
                // eslint-disable-next-line @next/next/no-img-element -- vista previa firmada por dos minutos; no pasa por el optimizador.
                ? <img src={r.imageUrl} alt={`${FIELD[r.field]} de @${r.username}`} className={cn("rounded-[0.5rem] bg-linea object-cover", r.field === "avatar" ? "size-16 rounded-full" : "h-16 w-28")} />
                : <span aria-hidden="true" className={cn("block bg-linea", r.field === "avatar" ? "size-16 rounded-full" : "h-16 w-28 rounded-[0.5rem]")} />
            ) : <span aria-hidden="true" className="hidden sm:block sm:w-16" />}
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2">
                <span className="etiqueta rounded-full bg-hueso/10 px-2 py-0.5 text-meta">{FIELD[r.field]}</span>
                {r.hidden ? <span className="etiqueta rounded-full bg-peligro-suave px-2 py-0.5 text-meta text-peligro">Oculta</span> : null}
                <Link href={`/u/${r.username}`} className={cn("font-medium underline-offset-4 hover:underline", focusRing)}>@{r.username}</Link>
              </p>
              {r.excerpt ? <p className="mt-1.5 line-clamp-2 text-nota text-arena">«{r.excerpt}»</p> : null}
              {r.reason ? <p className="mt-1.5 text-nota">Motivo: {r.reason}</p> : null}
              <p className="etiqueta mt-1.5 text-meta text-tabaco">{r.moderatedAt ? `Moderado ${when.format(new Date(r.moderatedAt))}` : "Sin moderación"}</p>
            </div>
            <Button variant={r.hidden ? "secondary" : "danger"} className="justify-self-start"
              onClick={() => { setTarget(r); setReason(""); setError(""); }}>
              {r.hidden ? "Restaurar" : `Ocultar ${FIELD[r.field].toLowerCase()}`}
            </Button>
          </li>
        ))}
      </ul>
      <Modal open={target !== null} onClose={() => setTarget(null)}
        title={target ? `${hide ? "Ocultar" : "Restaurar"} ${FIELD[target.field].toLowerCase()} de @${target.username}` : ""}
        description={hide ? "Deja de verse en el perfil público de inmediato." : "Vuelve a verse en el perfil público."}
        footer={<><Button variant="ghost" onClick={() => setTarget(null)}>Cancelar</Button>
          <Button variant={hide ? "danger" : "primary"} pending={pending} pendingLabel="Aplicando…" onClick={submit}>{hide ? "Ocultar" : "Restaurar"}</Button></>}>
        <Field label="Motivo" hint="Queda en la auditoría." error={error || undefined} required>
          <Textarea value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} className="min-h-24" />
        </Field>
      </Modal>
    </>
  );
}
