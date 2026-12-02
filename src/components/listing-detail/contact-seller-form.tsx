"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Field, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

/**
 * Forma del contrato acordado en BR-01 (contactSeller). Todavía no existe en el backend:
 * por ahora solo se usa en /dev/ui con respuestas simuladas.
 */
export type ContactSellerInput = { listingId: string; message: string; idempotencyKey: string };
export type ContactSellerError = "unauthenticated" | "unavailable" | "rate_limited" | "invalid" | "unknown";
export type ContactSellerResult = { ok: true } | { ok: false; error: ContactSellerError; message?: string };

/** Límite provisional del lado de la interfaz; el backend debe confirmarlo (BR-01). */
export const CONTACT_MESSAGE_MAX = 2000;

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

/**
 * Formulario para escribirle al vendedor. Conserva el texto ante cualquier error y reutiliza la misma
 * llave de idempotencia al reintentar, para que un doble envío no mande dos correos.
 */
export function ContactSellerForm({ listingId, sellerUsername, loginHref, profileHref, submit }: {
  listingId: string;
  sellerUsername: string;
  loginHref: string;
  profileHref: string;
  submit: (input: ContactSellerInput) => Promise<ContactSellerResult>;
}) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ContactSellerResult | null>(null);
  const key = useRef<string | null>(null);

  if (result?.ok) {
    return (
      <div className="grid gap-4">
        <Notice tone="success" role="status" title="Mensaje enviado">
          Se lo reenviamos a @{sellerUsername} por correo. Si te responde, te llegará a tu correo.
        </Notice>
        <Button variant="secondary" className="justify-self-start" onClick={() => { setResult(null); setMessage(""); }}>
          Escribir otro mensaje
        </Button>
      </div>
    );
  }

  const error = result && !result.ok ? result.error : null;
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending) return;
        const text = message.trim();
        if (!text) { setResult({ ok: false, error: "invalid", message: "Escribe tu mensaje antes de enviarlo." }); return; }
        key.current ??= newKey();
        setPending(true);
        try {
          const next = await submit({ listingId, message: text, idempotencyKey: key.current });
          if (next.ok) key.current = null;
          setResult(next);
        } catch {
          setResult({ ok: false, error: "unknown" });
        } finally {
          setPending(false);
        }
      }}
    >
      {error === "unauthenticated" ? (
        <Notice tone="warning" role="alert" title="Ingresa para escribirle al vendedor">
          <Link href={loginHref} className="text-hueso underline decoration-1 underline-offset-6">Ingresar o crear cuenta</Link>
        </Notice>
      ) : null}
      {error === "unavailable" ? (
        <Notice tone="warning" role="alert" title="Este vendedor no recibe mensajes por ahora">
          <Link href={profileHref} className="text-hueso underline decoration-1 underline-offset-6">Ver perfil del vendedor</Link>
        </Notice>
      ) : null}
      {error === "rate_limited" ? (
        <Notice tone="warning" role="alert" title="Enviaste varios mensajes seguidos">
          Espera unos minutos e inténtalo de nuevo. Tu mensaje sigue aquí.
        </Notice>
      ) : null}
      {error === "unknown" ? (
        <Notice tone="danger" role="alert" title="No pudimos enviar tu mensaje">
          Revisa tu conexión e inténtalo de nuevo. Tu mensaje sigue aquí.
        </Notice>
      ) : null}

      <Field
        label="Tu mensaje"
        hint={`DRVN se lo reenvía a @${sellerUsername} por correo. Pregunta lo que necesitas saber antes de ir a verlo.`}
        error={error === "invalid" ? result && !result.ok && result.message ? result.message : "Revisa tu mensaje e inténtalo de nuevo." : undefined}
        required
      >
        <Textarea
          name="message"
          value={message}
          maxLength={CONTACT_MESSAGE_MAX}
          onChange={(event) => { setMessage(event.target.value); if (error === "invalid") setResult(null); }}
          placeholder="Hola, ¿el auto sigue disponible? Me interesa verlo esta semana."
        />
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="etiqueta text-meta text-tabaco tabular-nums">
          {message.length.toLocaleString("es-MX")} / {CONTACT_MESSAGE_MAX.toLocaleString("es-MX")}
        </p>
        {error === "unavailable"
          ? <Link href={profileHref} className={buttonVariants({ variant: "secondary" })}>Ver perfil</Link>
          : <Button type="submit" pending={pending} pendingLabel="Enviando…" disabled={error === "unauthenticated"}>Enviar mensaje</Button>}
      </div>
    </form>
  );
}
