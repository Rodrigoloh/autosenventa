import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Marco sin texto sobre la foto. El contorno interior separa las fotos oscuras del fondo.
 * La foto debe llenar el marco: `size-full object-cover`.
 */
export function PhotoFrame({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-foto bg-grafito", className)}>
      {children ?? (
        <p className="etiqueta grid size-full place-items-center p-4 text-center text-dato text-arena">Sin fotos por ahora</p>
      )}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] border border-hueso/10" />
    </div>
  );
}
