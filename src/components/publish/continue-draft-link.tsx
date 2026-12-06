"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useSyncExternalStore } from "react";
import { focusRing } from "@/components/ui/styles";
import { PUBLISH_STEPS, type StepId } from "@/lib/listing-completeness";
import { readPublishExtras } from "@/lib/publish-local";
import { cn } from "@/lib/utils";

const subscribeNothing = () => () => {};

/**
 * «Continuar donde te quedaste»: abre el asistente en el último paso visitado en este navegador.
 * El paso todavía no se guarda en el servidor (BR-28); sin dato local abre el paso 1.
 */
export function ContinueDraftLink({ listingId }: { listingId: string }) {
  const step = useSyncExternalStore(subscribeNothing, () => readPublishExtras(listingId).step ?? null, () => null) as StepId | null;
  const title = PUBLISH_STEPS.find((item) => item.id === step)?.title;
  return (
    <Link href={`/cuenta/anuncios/${listingId}/editar${step ? `?paso=${step}` : ""}`}
      className={cn("inline-flex min-h-12 items-center gap-2 rounded-full bg-hueso pr-4 pl-5 text-base text-noche hover:bg-hueso/90", focusRing)}>
      <span className="flex flex-col items-start leading-tight">
        <span>Continuar donde te quedaste</span>
        {title ? <span className="etiqueta text-[0.625rem] text-noche/70">Paso {step} · {title}</span> : null}
      </span>
      <ChevronRight className="size-5" aria-hidden="true" />
    </Link>
  );
}
