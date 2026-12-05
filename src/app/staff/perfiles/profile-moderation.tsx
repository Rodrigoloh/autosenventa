"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { moderateProfileField } from "@/app/public-profile/actions";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/dialog";
import { focusRing } from "@/components/ui/styles";
import type { ProfileReport } from "@/lib/staff-panel/contract";
import { cn } from "@/lib/utils";

const FIELD = { avatar: "Foto", cover: "Portada", bio: "Bio" } as const;
const ERRORS: Record<string, string> = {
  INVALID: "Revisa el motivo.", NOT_FOUND: "Ese perfil ya no existe.", FORBIDDEN: "Tu cuenta no puede moderar perfiles.",
  AUTH_REQUIRED: "Tu sesión terminó. Vuelve a entrar.", UNKNOWN: "No pudimos aplicar el cambio. Intenta de nuevo.",
};
const when = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" });
const keyOf = (r: ProfileReport) => `${r.username}:${r.field}`;

/** Lista simulada (BR-27); ocultar y restaurar usan moderateProfileField de BR-25. */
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
    setReports((list) => list.map((r) => (keyOf(r) === keyOf(target) ? { ...r, hidden: hide } : r)));
    setStatus(`${FIELD[target.field]} de @${target.username} ${hide ? "oculta" : "restaurada"}.`);
    setTarget(null);
  });

  if (!reports.length) return <p className="text-nota text-arena">No hay perfiles reportados.</p>;
  return (
    <>
      <p role="status" className={cn("text-nota text-exito", !status && "sr-only")}>{status}</p>
      <ul className="grid gap-2">
        {reports.map((r) => (
          <li key={keyOf(r)} className="grid gap-3 rounded-[0.75rem] bg-tarjeta p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2">
                <span className="etiqueta rounded-full bg-hueso/10 px-2 py-0.5 text-meta">{FIELD[r.field]}</span>
                {r.hidden ? <span className="etiqueta rounded-full bg-peligro-suave px-2 py-0.5 text-meta text-peligro">Oculta</span> : null}
                <Link href={`/u/${r.username}`} className={cn("font-medium underline-offset-4 hover:underline", focusRing)}>@{r.username}</Link>
              </p>
              <p className="mt-1.5 text-nota">{r.reason}</p>
              {r.excerpt ? <p className="mt-1 line-clamp-2 text-nota text-arena">«{r.excerpt}»</p> : null}
              <p className="etiqueta mt-1.5 text-meta text-tabaco">Reportado {when.format(new Date(r.reportedAt))}</p>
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
          <Textarea value={reason} maxLength={280} onChange={(e) => setReason(e.target.value)} className="min-h-24" />
        </Field>
      </Modal>
    </>
  );
}
