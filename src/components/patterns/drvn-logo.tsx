import { cn } from "@/lib/utils";

/** Logo provisional hasta tener el SVG oficial. */
export function DrvnLogo({ className }: { className?: string }) {
  return (
    <span role="img" aria-label="drvn.mx" className={cn("inline-flex items-baseline gap-1 text-titulo-xs font-semibold tracking-[-0.04em] text-hueso", className)}>
      <span aria-hidden="true">drvn</span>
      <span aria-hidden="true" className="etiqueta text-meta font-normal text-acento">mx</span>
    </span>
  );
}
