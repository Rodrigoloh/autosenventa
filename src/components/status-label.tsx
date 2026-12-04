import type { ListingStatus } from "@/lib/constants";
import { LISTING_STATUS_LABELS } from "@/lib/listing-display";
import { cn } from "@/lib/utils";

/** Punto por estado. El naranja marca lo publicado; el rojo cálido apagado, lo que pide acción o se rechazó. */
const DOT: Record<ListingStatus | "queued", string> = {
  draft: "bg-tabaco",
  submitted: "bg-hueso",
  in_review: "bg-hueso",
  changes_requested: "bg-peligro",
  approved: "bg-arena",
  published: "bg-acento",
  paused: "bg-tabaco",
  rejected: "bg-peligro",
  archived: "bg-tabaco",
  queued: "bg-arena",
};

/** Estado como texto en DM Mono con un punto de color pequeño, sin caja. */
export function StatusLabel({ status, label, className }: { status: ListingStatus | "queued"; label?: string; className?: string }) {
  const text = label ?? (status === "queued" ? "En fila para la próxima semana" : LISTING_STATUS_LABELS[status]);
  return (
    <span className={cn("etiqueta inline-flex items-center gap-2 text-meta text-hueso", className)}>
      <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", DOT[status])} />
      {text}
    </span>
  );
}
