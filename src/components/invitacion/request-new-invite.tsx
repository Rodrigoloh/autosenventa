"use client";

import { useState, useTransition } from "react";
import { requestNewInvite } from "@/app/invitacion/actions";
import { Button } from "@/components/ui/button";

/** «Pedir otra invitación» desde una invitación vencida (request_invite_renewal). */
export function RequestNewInvite({ code }: { code: string }) {
  const [sent, setSent] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  if (sent) return <p role="status" className="text-cuerpo text-exito">Listo, te avisamos cuando tengamos otra.</p>;
  return (
    <>
      <Button variant="primary" disabled={pending} onClick={() => start(async () => {
        const result = await requestNewInvite(code);
        if (result.ok) setSent(true); else setFailed(true);
      })}>{pending ? "Enviando…" : "Pedir otra invitación"}</Button>
      {failed ? <p role="alert" className="text-nota text-peligro">No pudimos enviar la solicitud. Inténtalo de nuevo.</p> : null}
    </>
  );
}
