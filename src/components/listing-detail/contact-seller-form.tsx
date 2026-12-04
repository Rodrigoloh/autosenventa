"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Field, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { SafetyLink } from "./safety-link";
import {
  CONTACT_MESSAGE_MAX, contactLoginHref, retryAfterText, validateContactMessage,
  type ContactSellerInput, type ContactSellerResult,
} from "@/lib/contact";

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
const link = "text-hueso underline decoration-1 underline-offset-6";

/**
 * Formulario para escribirle al vendedor (BR-01). Conserva el texto ante cualquier error y reutiliza la misma
 * llave de idempotencia al reintentar, para que un doble envío no mande dos correos.
 * Todavía no está conectado: en el sitio, el detalle muestra «Ver perfil del vendedor».
 */
export function ContactSellerForm({ listingId, sellerUsername, profileHref, submit }: {
  listingId: string;
  sellerUsername: string;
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
        <Notice tone="success" role="status" title="Mensaje en camino">
          @{sellerUsername} recibirá tu mensaje con tu nombre de usuario.
        </Notice>
        <Button variant="secondary" className="justify-self-start" onClick={() => { setResult(null); setMessage(""); }}>
          Escribir otro mensaje
        </Button>
      </div>
    );
  }

  const failure = result && !result.ok ? result : null;
  const error = failure?.error ?? null;
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending) return;
        const invalid = validateContactMessage(message);
        if (invalid) { setResult({ ok: false, error: "invalid", message: invalid }); return; }
        key.current ??= newKey();
        setPending(true);
        try {
          const next = await submit({ listingId, message: message.trim(), idempotencyKey: key.current });
          if (next.ok) key.current = null;
          setResult(next);
        } catch {
          setResult({ ok: false, error: "unknown", message: "" });
        } finally {
          setPending(false);
        }
      }}
    >
      {error === "unauthenticated" ? (
        <Notice tone="warning" role="alert" title="Ingresa para escribirle al vendedor">
          Tu mensaje no se guarda al salir. <Link href={contactLoginHref(listingId)} className={link}>Ingresar o crear cuenta</Link>
        </Notice>
      ) : null}
      {error === "unavailable" ? (
        <Notice tone="warning" role="alert" title="Este vendedor no recibe mensajes por ahora">
          <Link href={profileHref} className={link}>Ver perfil del vendedor</Link>
        </Notice>
      ) : null}
      {error === "rate_limited" ? (
        <Notice tone="warning" role="alert" title="Enviaste varios mensajes seguidos">
          {retryAfterText(failure?.retryAfterSeconds)} Tu mensaje sigue aquí.
        </Notice>
      ) : null}
      {error === "unknown" ? (
        <Notice tone="danger" role="alert" title="No pudimos enviar tu mensaje">
          Revisa tu conexión e inténtalo de nuevo. Tu mensaje sigue aquí.
        </Notice>
      ) : null}

      <Field
        label="Tu mensaje"
        hint={`@${sellerUsername} solo verá tu nombre de usuario y este mensaje.`}
        error={error === "invalid" ? failure?.fieldErrors?.message ?? failure?.message ?? "Revisa tu mensaje e inténtalo de nuevo." : undefined}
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
          : <Button type="submit" pending={pending} pendingLabel="Enviando…">Enviar mensaje</Button>}
      </div>
      <SafetyLink />
    </form>
  );
}
