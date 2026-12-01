import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Dale el tamaño del contenido final para evitar saltos. */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div {...props} aria-hidden="true" className={cn("rounded-control bg-linea motion-safe:animate-pulse", className)} />
  );
}

export function SkeletonGroup({ label = "Cargando…", className, children }: {
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
