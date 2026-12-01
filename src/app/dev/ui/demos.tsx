"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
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
