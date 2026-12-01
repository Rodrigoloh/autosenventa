"use client";

import { CircleAlert, CircleCheck, X } from "lucide-react";
import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "./button";

type ToastTone = "success" | "error";
type ToastItem = { id: number; tone: ToastTone; message: string };
type ShowToast = (toast: { tone?: ToastTone; message: string }) => void;

const SUCCESS_DURATION_MS = 6000;
const MAX_TOASTS = 3;
const ToastContext = createContext<ShowToast | null>(null);

/**
 * Confirma acciones breves. Los éxitos se cierran solos, con pausa al pasar el cursor o enfocar.
 * Los errores esperan a que la persona los cierre. Lo que haya que corregir va en la página.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const show = useCallback<ShowToast>(({ tone = "success", message }) => {
    nextId.current += 1;
    const toast = { id: nextId.current, tone, message };
    setToasts((current) => [...current, toast].slice(-MAX_TOASTS));
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const renderTone = (tone: ToastTone) => toasts
    .filter((toast) => toast.tone === tone)
    .map((toast) => <ToastMessage key={toast.id} toast={toast} onDismiss={dismiss} />);

  return (
    <ToastContext value={show}>
      {children}
      {/* Las regiones existen desde el inicio para que los lectores de pantalla anuncien los cambios. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 grid gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:left-auto sm:w-md">
        <div role="alert" aria-atomic="false" className="grid gap-2">{renderTone("error")}</div>
        <div role="status" aria-atomic="false" className="grid gap-2">{renderTone("success")}</div>
      </div>
    </ToastContext>
  );
}

export function useToast() {
  const show = use(ToastContext);
  if (!show) throw new Error("useToast debe usarse dentro de ToastProvider.");
  return show;
}

function ToastMessage({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: number) => void }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const Icon = toast.tone === "error" ? CircleAlert : CircleCheck;

  useEffect(() => {
    if (toast.tone === "error" || paused) return;
    const timeout = window.setTimeout(() => onDismiss(toast.id), SUCCESS_DURATION_MS);
    return () => window.clearTimeout(timeout);
  }, [onDismiss, paused, toast.id, toast.tone]);

  return (
    <div
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      className="pointer-events-auto flex items-center gap-3 rounded-panel border border-linea-fuerte bg-carbon text-hueso py-2 pr-2 pl-4 text-cuerpo shadow-flotante"
    >
      <Icon className={toast.tone === "error" ? "size-5 shrink-0 text-peligro" : "size-5 shrink-0 text-exito"} aria-hidden="true" />
      <p className="min-w-0 flex-1 wrap-break-word">{toast.message}</p>
      <Button variant="ghost" size="icon" aria-label="Cerrar aviso" onClick={() => onDismiss(toast.id)}>
        <X aria-hidden="true" />
      </Button>
    </div>
  );
}
