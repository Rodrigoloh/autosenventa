import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import { PUBLISH_STEPS } from "@/lib/br28-draft";
import { cn } from "@/lib/utils";

/**
 * «Continuar donde te quedaste»: abre el asistente en `listings.last_step` (BR-28), en cualquier dispositivo.
 * Un borrador anterior al asistente tiene `null` y abre el paso 1.
 */
export function ContinueDraftLink({ listingId, lastStep }: { listingId: string; lastStep: number | null | undefined }) {
  const step = PUBLISH_STEPS.find((item) => item.id === lastStep);
  return (
    <Link href={`/cuenta/anuncios/${listingId}/editar${step ? `?paso=${step.id}` : ""}`}
      className={cn("inline-flex min-h-12 items-center gap-2 rounded-full bg-hueso pr-4 pl-5 text-base text-noche hover:bg-hueso/90", focusRing)}>
      <span className="flex flex-col items-start leading-tight">
        <span>Continuar donde te quedaste</span>
        {step ? <span className="etiqueta text-[0.625rem] text-noche/70">Paso {step.id} · {step.title}</span> : null}
      </span>
      <ChevronRight className="size-5" aria-hidden="true" />
    </Link>
  );
}
