"use client";

import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { buttonVariants, type ButtonVariants } from "./button-variants";

type ButtonProps = ComponentProps<"button"> & ButtonVariants & {
  /** Bloquea el envío sin quitar el foco. Usa `pendingLabel` para decir qué está pasando. */
  pending?: boolean;
  pendingLabel?: string;
};

export function Button({
  variant, size, pending = false, pendingLabel, type = "button", className, children, onClick, ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      aria-disabled={pending || undefined}
      onClick={(event) => {
        // Cancelar el clic también evita el envío con Enter.
        if (pending) event.preventDefault();
        else onClick?.(event);
      }}
      className={cn(buttonVariants({ variant, size }), className)}
    >
      {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}
