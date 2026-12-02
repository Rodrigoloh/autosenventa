"use client";

import { useState } from "react";
import { ContactSellerForm } from "@/components/listing-detail/contact-seller-form";
import { Button } from "@/components/ui/button";
import { CONTACT_MESSAGES } from "@/lib/contact";
import { Modal, Sheet } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { Tabs } from "@/components/ui/tabs";
import { ToastProvider, useToast } from "@/components/ui/toast";

export function PendingDemo() {
  const [pending, setPending] = useState(false);
  return (
    <>
      <Button variant="secondary" pending={pending} pendingLabel="Guardando…" onClick={() => setPending(true)}>Guardar borrador</Button>
      {pending ? <Button variant="ghost" onClick={() => setPending(false)}>Reiniciar ejemplo</Button> : null}
    </>
  );
}

export function DialogDemo() {
  const [open, setOpen] = useState<"modal" | "sheet" | null>(null);
  const close = () => setOpen(null);
  return (
    <div className="flex flex-wrap gap-3">
      <Button variant="secondary" onClick={() => setOpen("modal")}>Abrir Modal</Button>
      <Button variant="secondary" onClick={() => setOpen("sheet")}>Abrir Sheet</Button>

      <Modal
        open={open === "modal"}
        onClose={close}
        title="¿Eliminar este borrador?"
        description="También se borrarán sus fotos. No podrás recuperarlo."
        footer={<><Button variant="secondary" onClick={close}>Conservar</Button><Button variant="danger" onClick={close}>Eliminar borrador</Button></>}
      >
        <p>Mazda MX-5 1994 · 9 fotos</p>
      </Modal>

      <Sheet
        open={open === "sheet"}
        onClose={close}
        title="Filtrar autos"
        footer={<><Button variant="ghost" onClick={close}>Limpiar</Button><Button onClick={close}>Aplicar filtros</Button></>}
      >
        <div className="grid gap-5">
          <Field label="Buscar" hint="Año, ciudad o versión."><Input name="demo-search" /></Field>
          <Field label="Marca"><Select name="demo-brand"><option>Todas</option><option>Mazda</option></Select></Field>
          <Field label="Modelo"><Select name="demo-model"><option>Todos</option><option>MX-5</option></Select></Field>
        </div>
      </Sheet>
    </div>
  );
}

export function TabsDemo() {
  return (
    <Tabs
      label="Información del auto"
      items={[
        { id: "historia", label: "Historia", content: <p className="max-w-[65ch]">Lo compré en 2018 y lo manejo los fines de semana.</p> },
        { id: "defectos", label: "Lo que debes saber", content: <p>Tiene un rayón en la salpicadera izquierda.</p> },
        { id: "servicios", label: "Servicios", content: <p>Afinación mayor en junio de 2025, a los 80,000 km.</p> },
      ]}
    />
  );
}

export function ToastDemo() {
  return <ToastProvider><ToastButtons /></ToastProvider>;
}

function ToastButtons() {
  const showToast = useToast();
  return (
    <div className="flex flex-wrap gap-3">
      <Button variant="secondary" onClick={() => showToast({ message: "Publicamos tu comentario." })}>Mostrar éxito</Button>
      <Button variant="secondary" onClick={() => showToast({ tone: "error", message: "No pudimos publicar tu comentario. Inténtalo de nuevo." })}>Mostrar error</Button>
    </div>
  );
}

const contactOutcomes = {
  ok: "Enviado",
  unauthenticated: "Sin sesión (unauthenticated)",
  unavailable: "Vendedor no disponible (unavailable)",
  rate_limited: "Demasiados mensajes (rate_limited)",
  invalid: "Mensaje inválido (invalid)",
  unknown: "Error desconocido (unknown)",
} as const;

/** BR-01 con respuestas simuladas. En el sitio, la barra dice «Ver perfil del vendedor» hasta integrar el contrato. */
export function ContactDemo() {
  const [outcome, setOutcome] = useState<keyof typeof contactOutcomes>("ok");
  const [available, setAvailable] = useState(true);
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(0);
  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Respuesta simulada">
          <Select value={outcome} onChange={(event) => setOutcome(event.target.value as keyof typeof contactOutcomes)}>
            {Object.entries(contactOutcomes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </Field>
        <Field label="contactAvailable">
          <Select value={String(available)} onChange={(event) => setAvailable(event.target.value === "true")}>
            <option value="true">true: el vendedor recibe mensajes</option>
            <option value="false">false: solo perfil</option>
          </Select>
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-panel border border-linea p-4">
        <p className="precio mr-auto text-nombre">$520,000</p>
        {available
          ? <Button onClick={() => { setRound((n) => n + 1); setOpen(true); }}>Escribir al vendedor</Button>
          : <Button variant="primary">Ver perfil del vendedor</Button>}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Escribir al vendedor" description="Mercedes-Benz 380 SL · $520,000">
        <ContactSellerForm
          key={round}
          listingId="demo"
          sellerUsername="prueba_auto"
          profileHref="#contacto"
          submit={async () => {
            await new Promise((resolve) => setTimeout(resolve, 900));
            // Respuestas con la forma confirmada de BR-01. Los textos de `message` son simulados.
            if (outcome === "ok") return { ok: true, status: "queued" };
            if (outcome === "invalid") return { ok: false, error: "invalid", message: CONTACT_MESSAGES.tooLong, fieldErrors: { message: CONTACT_MESSAGES.tooLong } };
            if (outcome === "rate_limited") return { ok: false, error: "rate_limited", message: "Demasiados mensajes. (simulado)", retryAfterSeconds: 300 };
            return { ok: false, error: outcome, message: "Mensaje del servidor (simulado)" };
          }}
        />
      </Sheet>
    </div>
  );
}
