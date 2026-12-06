"use client";

import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { Notice } from "@/components/ui/notice";
import { focusRing } from "@/components/ui/styles";
import { FEATURED_HINT_SCORE, PUBLISH_STEPS, type WizardIssue, type StepId } from "@/lib/listing-completeness";
import { readinessItems } from "@/lib/listing-review";
import { cn } from "@/lib/utils";
import { secondaryButton } from "./fields";
import { ScoreRing } from "./score";
import type { WizardContext } from "./types";

export function StepReview({ ctx, missingByStep }: { ctx: WizardContext; missingByStep: Map<StepId, WizardIssue[]> }) {
  const { evaluation, goTo, submitting, submitError } = ctx;
  const { score } = evaluation.completeness;
  const { suggestions } = evaluation;
  const ready = evaluation.canSubmit;
  const profileMissing = missingByStep.get(7) ?? [];
  const serverItems = submitError?.codes?.length ? readinessItems(submitError.codes, false) : [];

  return (
    <div className="space-y-9">
      {ctx.reviewNote ? <Notice tone="warning" title="El equipo pidió cambios">{ctx.reviewNote}</Notice> : null}

      <section aria-labelledby="resumen">
        <h2 id="resumen" className="text-guia text-hueso">Resumen</h2>
        <ol className="mt-3 divide-y divide-linea rounded-[1rem] border border-hueso/10 bg-tarjeta">
          {PUBLISH_STEPS.filter((item) => item.id < 7).map((item) => {
            const missing = missingByStep.get(item.id) ?? [];
            return (
              <li key={item.id} className="px-4 py-3">
                <div className="flex min-h-12 items-center gap-3">
                  <span aria-hidden="true" className={cn("grid size-7 shrink-0 place-items-center rounded-full", missing.length ? "border border-peligro/70" : "bg-exito-suave text-exito")}>
                    {missing.length ? <span className="size-2 rounded-full bg-peligro" /> : <Check className="size-4" />}
                  </span>
                  <span className="min-w-0 flex-1 text-base text-hueso">{item.title}<span className="sr-only">{missing.length ? ": le falta información" : ": completo"}</span></span>
                  <button type="button" onClick={() => goTo(item.id)} className={cn("min-h-12 px-2 text-nota text-arena underline underline-offset-4 hover:text-hueso", focusRing)}>
                    {missing.length ? "Completar" : "Editar"}<span className="sr-only"> {item.title}</span>
                  </button>
                </div>
                {missing.length ? (
                  <ul className="mb-1 ml-10 space-y-0.5">
                    {missing.map((entry) => (
                      <li key={entry.field}>
                        <button type="button" onClick={() => goTo(entry.step, entry.field)} className={cn("min-h-11 text-left text-nota text-peligro underline decoration-peligro/40 underline-offset-4", focusRing)}>{entry.message}</button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ol>
        {profileMissing.length ? (
          <p className="mt-3 text-nota text-peligro">{profileMissing[0].message} <Link href="/cuenta/perfil" className="underline underline-offset-4">Ir a mi perfil</Link></p>
        ) : null}
      </section>

      <section aria-labelledby="puntaje" className="rounded-[1rem] border border-hueso/10 bg-tarjeta p-5">
        <h2 id="puntaje" className="sr-only">Puntaje de la ficha</h2>
        <ScoreRing score={score} size="lg" />
        {suggestions.length ? (
          <>
            <p className="mt-4 text-nota text-arena">Para subirlo:</p>
            <ul className="mt-1 divide-y divide-linea">
              {suggestions.slice(0, 6).map((suggestion) => (
                <li key={`${suggestion.field}-${suggestion.label}`}>
                  <button type="button" onClick={() => goTo(suggestion.step, suggestion.field)} className={cn("flex min-h-12 w-full items-center gap-3 text-left text-base text-hueso", focusRing)}>
                    <span className="etiqueta w-9 shrink-0 text-nota text-acento">+{suggestion.points}</span>
                    <span className="min-w-0 flex-1">{suggestion.label.replace(/^\+\d+ si /, "Si ")}</span>
                    <ChevronRight className="size-4 shrink-0 text-arena" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : <p className="mt-3 text-nota text-exito">Tu ficha está completa. Así se verá con el distintivo «Ficha completa».</p>}
      </section>

      {ready && score < FEATURED_HINT_SCORE ? (
        <Notice tone="info" title="Con más información tu auto puede salir en destacados">Puedes enviarlo así; las sugerencias de arriba son opcionales.</Notice>
      ) : null}

      {submitError ? (
        <Notice tone="danger" role="alert" title={submitError.message}>
          {serverItems.length ? <ul className="mt-1 list-disc space-y-1 pl-5">{serverItems.map((item) => <li key={item.code}>{item.message}</li>)}</ul> : null}
        </Notice>
      ) : null}

      <Link href={`/cuenta/anuncios/${ctx.listingId}/vista-previa`} onClick={() => void ctx.runSave()} className={cn(secondaryButton, "w-full")}>Vista previa</Link>
      <p id="enviar-ayuda" className="text-nota text-arena" aria-live="polite">
        {submitting ? "Enviando…" : ready ? "Todo lo obligatorio está listo. Envíalo con el botón de abajo." : "Falta información obligatoria. «Enviar a revisión» te lleva a lo primero que falta."}
      </p>
    </div>
  );
}
