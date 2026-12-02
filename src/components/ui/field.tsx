"use client";

import { CircleAlert } from "lucide-react";
import { createContext, use, useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { focusRing } from "./styles";

type FieldContextValue = { id: string; describedBy?: string; invalid: boolean; required: boolean };
const FieldContext = createContext<FieldContextValue | null>(null);

/** Une etiqueta, ayuda y error con un solo control: Input, Select o Textarea. */
export function Field({ id, label, hint, error, required = false, className, children }: {
  id?: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = `${controlId}-ayuda`;
  const errorId = `${controlId}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;

  return (
    <FieldContext value={{ id: controlId, describedBy, invalid: Boolean(error), required }}>
      <div className={cn("grid min-w-0 content-start gap-1.5", className)}>
        <label htmlFor={controlId} className="text-cuerpo font-medium text-hueso">{label}</label>
        {hint ? <p id={hintId} className="text-nota text-arena">{hint}</p> : null}
        {children}
        {error ? (
          <p id={errorId} className="flex items-start gap-1.5 text-nota font-medium text-peligro">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{error}
          </p>
        ) : null}
      </div>
    </FieldContext>
  );
}

type ControlProps = Pick<ComponentProps<"input">, "id" | "required" | "aria-describedby" | "aria-invalid">;

function useControlProps(props: ControlProps) {
  const field = use(FieldContext);
  return {
    id: field?.id ?? props.id,
    required: props.required ?? field?.required,
    "aria-describedby": [field?.describedBy, props["aria-describedby"]].filter(Boolean).join(" ") || undefined,
    "aria-invalid": props["aria-invalid"] ?? (field?.invalid || undefined),
  };
}

// 16 px como mínimo: con menos, Safari en iOS acerca la página al enfocar el campo.
export const controlClass = [
  "min-h-11 w-full min-w-0 rounded-foto border border-borde-control bg-carbon px-3.5 py-2 text-cuerpo text-hueso scheme-dark",
  "placeholder:text-tabaco hover:border-arena disabled:cursor-not-allowed disabled:border-linea-fuerte disabled:text-tabaco",
  "aria-invalid:border-2 aria-invalid:border-peligro",
  focusRing,
];

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input {...props} {...useControlProps(props)} className={cn(controlClass, className)} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea {...props} {...useControlProps(props)} className={cn(controlClass, "min-h-32 resize-y", className)} />;
}

/** Conserva el selector nativo, más cómodo en el celular. */
export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select {...props} {...useControlProps(props)} className={cn(controlClass, className)} />;
}
