"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Acciones siempre visibles en la parte inferior. */
  footer?: ReactNode;
};

/**
 * Usa el <dialog> nativo: el navegador bloquea el fondo, cierra con Escape y devuelve el foco.
 * Mantén el componente montado y cambia `open`; si se desmonta abierto, el foco no regresa.
 * Los toasts quedan detrás, así que los errores de un diálogo se muestran dentro con Notice.
 */
function DialogBase({ open, onClose, title, description, children, footer, className }: DialogProps & { className: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-titulo`}
      aria-describedby={description ? `${id}-descripcion` : undefined}
      onClose={(event) => {
        // Ignora el cierre de un diálogo anidado.
        if (event.target === event.currentTarget) onClose();
      }}
      // Cierra solo si el clic empieza y termina en el fondo, no al arrastrar para seleccionar texto.
      onPointerDown={(event) => { pressedBackdrop.current = event.target === event.currentTarget; }}
      onClick={(event) => {
        if (pressedBackdrop.current && event.target === event.currentTarget) event.currentTarget.close();
        pressedBackdrop.current = false;
      }}
      className={cn(
        "flex-col overflow-hidden overscroll-contain bg-noche p-0 font-sans text-hueso shadow-flotante ring-1 ring-linea-fuerte scheme-dark open:flex backdrop:bg-black/70",
        className,
      )}
    >
      <header className="flex shrink-0 items-start justify-between gap-4 border-b border-linea py-3 pl-5 pr-3">
        <div className="min-w-0 py-2">
          <h2 id={`${id}-titulo`} className="titulo text-titulo-xs">{title}</h2>
          {description ? <p id={`${id}-descripcion`} className="mt-1 text-cuerpo text-arena">{description}</p> : null}
        </div>
        <Button variant="ghost" size="icon" aria-label="Cerrar" className="shrink-0" onClick={() => ref.current?.close()}>
          <X aria-hidden="true" />
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
      {footer ? (
        <footer className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-linea px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {footer}
        </footer>
      ) : null}
    </dialog>
  );
}

export function Modal(props: DialogProps) {
  return <DialogBase {...props} className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg rounded-panel" />;
}

/** Panel inferior en el celular y lateral desde 640 px. */
export function Sheet(props: DialogProps) {
  return (
    <DialogBase
      {...props}
      className="mx-0 mt-auto mb-0 max-h-[88dvh] w-full max-w-none rounded-t-panel sm:my-0 sm:mr-0 sm:ml-auto sm:h-dvh sm:max-h-none sm:w-md sm:rounded-none"
    />
  );
}

/** Imagen en grande con sus acciones (p. ej. foto de perfil y portada en Mi cuenta). */
export function Lightbox(props: DialogProps) {
  return <DialogBase {...props} className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-4xl rounded-panel" />;
}
