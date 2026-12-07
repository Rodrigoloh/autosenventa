"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Ellipsis } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { deleteDraftAction, submitListingForReviewAction } from "@/app/cuenta/anuncios/actions";
import { autosavePublishDraftAction } from "@/app/cuenta/anuncios/publish-actions";
import { Modal } from "@/components/ui/dialog";
import { focusRing } from "@/components/ui/styles";
import {
  ATTESTATIONS, evaluatePublishDraft, PUBLISH_STEPS, SCORE_TARGETS, type PublishDraft, type WizardIssue, type StepId,
} from "@/lib/br28-draft";
import { extrasFromDraft, forgetPublishExtras, mergeExtras, readPublishExtras, writePublishExtras } from "@/lib/publish-local";
import { listingActionErrorText } from "@/lib/seller-access";
import { CAMPO_DE_PATCH, type CampoFicha, type ResultadoLectura } from "@/lib/captura/a-br28";
import { captureMetaField } from "@/lib/captura/contrato-br30";
import { LECTOR_VERSION } from "@/lib/captura/lector";
import { cn } from "@/lib/utils";
import { DetectadosContext, type Detectados } from "./detectado";
import { BottomSheet, control, primaryButton, secondaryButton } from "./fields";
import { ScoreRing } from "./score";
import { StepAuto } from "./step-auto";
import { StepDetails } from "./step-details";
import { StepDocuments } from "./step-documents";
import { StepMaintenance } from "./step-maintenance";
import { StepPhotos } from "./step-photos";
import { StepReview } from "./step-review";
import { StepStory } from "./step-story";
import type { WizardContext, WizardData, WizardPhoto } from "./types";

type SaveState = { state: "idle" | "saving" | "saved" | "error"; at?: number; message?: string };

function savedLabel(save: SaveState, now: number) {
  if (save.state === "saving") return "Guardando…";
  if (save.state === "error") return save.message ?? "No se guardó. Reintentando…";
  if (save.state === "saved" && save.at) {
    const seconds = Math.max(1, Math.round((now - save.at) / 1000));
    return seconds < 60 ? `Guardado hace ${seconds} s` : `Guardado hace ${Math.round(seconds / 60)} min`;
  }
  return "Se guarda solo mientras escribes";
}

const subscribeNothing = () => () => {};
const TEXT_ENTRY = "input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=button]), textarea, select";

export function PublishWizard({ data }: { data: WizardData }) {
  const router = useRouter();
  const { listingId } = data;
  const [draft, setDraft] = useState<PublishDraft>(data.draft);
  const [photos, setPhotos] = useState<WizardPhoto[]>(data.photos);
  const [step, setStep] = useState<StepId>(data.initialStep);
  const [visited, setVisited] = useState<Set<StepId>>(() => new Set(PUBLISH_STEPS.filter((item) => item.id <= data.initialStep).map((item) => item.id)));
  const [attempted, setAttempted] = useState<Set<StepId>>(() => new Set());
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [save, setSave] = useState<SaveState>({ state: "idle" });
  const [now, setNow] = useState(() => Date.now());
  const [announcement, setAnnouncement] = useState("");
  const [stepsOpen, setStepsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  /** Campos llenados por «Leer» que el vendedor no ha editado (chip DETECTADO). */
  const [detectados, setDetectados] = useState<Detectados>({});
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(draft);
  const saveRef = useRef<() => Promise<boolean>>(async () => true);
  useEffect(() => { latest.current = draft; }, [draft]);
  /** Paso que se guarda como `listings.last_step` (BR-28) para «Continuar donde te quedaste». */
  const stepRef = useRef<StepId>(data.initialStep);

  // Lo que solo vive en el navegador (BR-28) se aplica en el primer render del cliente, para no desajustar la hidratación.
  const extrasRaw = useSyncExternalStore(subscribeNothing, () => window.localStorage.getItem(`drvn:publicar:${listingId}`) ?? "", () => null);
  const hydrated = extrasRaw !== null;
  const [merged, setMerged] = useState(false);
  if (hydrated && !merged) {
    setMerged(true);
    const extras = readPublishExtras(listingId);
    setDraft((current) => mergeExtras(current, extras));
    setDetectados((extras.detectados ?? {}) as Detectados);
  }

  // Las fotos llegan de nuevo del servidor después de subir, ordenar o quitar.
  const photoSignature = data.photos.map((photo) => `${photo.id}:${photo.isCover}:${photo.deletionPending}`).join("|");
  const [syncedPhotos, setSyncedPhotos] = useState(photoSignature);
  if (photoSignature !== syncedPhotos) {
    setSyncedPhotos(photoSignature);
    setPhotos(data.photos);
  }

  const photoCount = photos.filter((photo) => !photo.deletionPending).length;
  // «Tomas clave» del puntaje: las tomas guardadas en `listing_media.shot`.
  const shotKey = photos.filter((photo) => !photo.deletionPending).map((photo) => photo.shot ?? "").join(",");
  const shots = useMemo(() => shotKey.split(",").filter(Boolean), [shotKey]);
  // Validez de marca y modelo según las taxonomías cargadas: texto libre, o ids de catálogo relacionados.
  const taxonomy = useMemo(() => {
    const customBrand = draft.customBrand.trim().length > 0;
    const brand = customBrand || data.brands.some((item) => item.id === draft.brandId);
    const model = draft.customModel.trim().length > 0 || (!customBrand && data.models.some((item) => item.id === draft.modelId && item.brand_id === draft.brandId));
    return { brand, model };
  }, [draft.customBrand, draft.customModel, draft.brandId, draft.modelId, data.brands, data.models]);
  const evaluation = useMemo(() => {
    const result = evaluatePublishDraft(draft, { photoCount, shots, hasPublicUsername: data.hasPublicUsername, weights: data.weights, taxonomy });
    // Los obligatorios también suman (40 de 100), pero ya aparecen como faltantes: las sugerencias son solo lo recomendado.
    return { ...result, suggestions: result.suggestions.filter((item) => item.key in SCORE_TARGETS) };
  }, [draft, photoCount, shots, data.hasPublicUsername, data.weights, taxonomy]);
  const missingByStep = useMemo(() => {
    const map = new Map<StepId, WizardIssue[]>();
    for (const item of evaluation.issues) map.set(item.step, [...(map.get(item.step) ?? []), item]);
    return map;
  }, [evaluation]);

  /** Guarda si hay cambios. Si la red falla, reintenta solo cada 5 s hasta lograrlo. */
  const runSave = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (!dirty.current) return true;
    dirty.current = false;
    setSave({ state: "saving" });
    const retry = () => { dirty.current = true; timer.current = setTimeout(() => void saveRef.current(), 5000); };
    try {
      const extras = readPublishExtras(listingId);
      // `capture_meta` de BR-30: sin el texto pegado, solo qué se detectó, qué se corrigió y cómo se etiquetaron las tomas.
      const meta = extras.leidos || extras.captura ? captureMetaField({
        lector_version: LECTOR_VERSION,
        campos_detectados: extras.leidos ?? {},
        campos_corregidos: extras.corregidos ?? [],
        tomas_por_camara: extras.captura?.tomasPorCamara ?? 0,
        tomas_etiquetadas_a_mano: extras.captura?.tomasAMano ?? 0,
      }) : undefined;
      const result = await autosavePublishDraftAction(listingId, latest.current, stepRef.current, meta);
      if (result.ok) {
        setServerErrors({});
        setSave({ state: "saved", at: Date.parse(result.savedAt) || Date.now() });
        return true;
      }
      setServerErrors(result.fieldErrors ?? {});
      setSave({ state: "error", message: result.code === "invalid" ? "No se guardó: revisa el campo marcado." : result.message });
      if (result.code === "unknown") retry();
      return false;
    } catch {
      setSave({ state: "error", message: "Sin conexión. Reintentando…" });
      retry();
      return false;
    }
  }, [listingId]);
  useEffect(() => { saveRef.current = runSave; }, [runSave]);

  const apply = useCallback((patch: Partial<PublishDraft>) => {
    setDraft((current) => {
      const next = { ...current, ...patch };
      writePublishExtras(listingId, extrasFromDraft(next));
      latest.current = next;
      return next;
    });
    dirty.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void runSave(), 1200);
  }, [listingId, runSave]);

  /** Cambio del vendedor: un campo DETECTADO que se edita deja de serlo y cuenta como corregido. */
  const set = useCallback((patch: Partial<PublishDraft>) => {
    const editados = (Object.keys(patch) as (keyof PublishDraft)[]).map((key) => CAMPO_DE_PATCH[key]).filter((campo): campo is CampoFicha => Boolean(campo));
    setDetectados((current) => {
      const quitar = editados.filter((campo) => current[campo]);
      if (!quitar.length) return current;
      const next = { ...current };
      for (const campo of quitar) delete next[campo];
      const extras = readPublishExtras(listingId);
      writePublishExtras(listingId, { detectados: next, corregidos: [...new Set([...(extras.corregidos ?? []), ...quitar])] });
      return next;
    });
    apply(patch);
  }, [apply, listingId]);

  /** «Leer»: vuelca en el borrador solo lo que estaba vacío y marca esos campos. No guarda el texto pegado. */
  const aplicarLectura = useCallback((resultado: ResultadoLectura) => {
    if (!Object.keys(resultado.patch).length) return;
    const nuevos = resultado.detectados as Detectados;
    setDetectados((current) => {
      const next = { ...current, ...nuevos };
      const extras = readPublishExtras(listingId);
      const leidos = Object.fromEntries(Object.entries(nuevos).filter(([campo]) => campo !== "story").map(([campo, item]) => [campo, item!.valor.slice(0, 120)]));
      writePublishExtras(listingId, { detectados: next, leidos: { ...(extras.leidos ?? {}), ...leidos } });
      return next;
    });
    apply(resultado.patch);
  }, [apply, listingId]);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 5000);
    const beforeUnload = (event: BeforeUnloadEvent) => { if (dirty.current) event.preventDefault(); };
    window.addEventListener("beforeunload", beforeUnload);
    return () => { clearInterval(tick); window.removeEventListener("beforeunload", beforeUnload); };
  }, []);

  // Teclado virtual: con el teclado abierto se oculta la barra fija y el campo activo se lleva al centro.
  useEffect(() => {
    const viewport = window.visualViewport;
    let tallest = window.innerHeight;
    const reveal = (element: Element | null) => {
      if (!(element instanceof HTMLElement) || !element.matches(TEXT_ENTRY)) return;
      const visible = viewport?.height ?? window.innerHeight;
      const rect = element.getBoundingClientRect();
      if (rect.top < 96 || rect.bottom > visible - 24) element.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
    };
    const update = () => {
      tallest = Math.max(tallest, window.innerHeight);
      const height = viewport?.height ?? window.innerHeight;
      const open = tallest - height > 150 && document.activeElement instanceof HTMLElement && document.activeElement.matches(TEXT_ENTRY);
      setKeyboardOpen(open);
      if (open) requestAnimationFrame(() => reveal(document.activeElement));
    };
    const focusIn = (event: FocusEvent) => { setTimeout(() => { update(); reveal(event.target as Element); }, 320); };
    const focusOut = () => setTimeout(update, 120);
    viewport?.addEventListener("resize", update);
    window.addEventListener("resize", update);
    document.addEventListener("focusin", focusIn);
    document.addEventListener("focusout", focusOut);
    return () => {
      viewport?.removeEventListener("resize", update);
      window.removeEventListener("resize", update);
      document.removeEventListener("focusin", focusIn);
      document.removeEventListener("focusout", focusOut);
    };
  }, []);

  const focusField = useCallback((field: string) => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const target = document.getElementById(`campo-${field}`);
      if (!target) { window.scrollTo({ top: 0 }); return; }
      target.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      const focusable = target.querySelector<HTMLElement>("input, textarea, select, button");
      focusable?.focus({ preventScroll: true });
    }));
  }, []);

  const goTo = useCallback((next: StepId, field?: string) => {
    setStep(next);
    setVisited((current) => new Set(current).add(next));
    setStepsOpen(false);
    if (stepRef.current !== next) { stepRef.current = next; dirty.current = true; }
    const url = new URL(window.location.href);
    url.searchParams.set("paso", String(next));
    window.history.replaceState(null, "", url);
    void runSave();
    if (field) focusField(field);
    else requestAnimationFrame(() => window.scrollTo({ top: 0 }));
  }, [focusField, runSave]);

  /** «Siguiente» o «Enviar» con faltantes: marca el paso, lleva al primer campo y lo explica en una frase. */
  const showMissing = useCallback((items: WizardIssue[]) => {
    const first = items[0];
    if (!first) return;
    setAttempted((current) => { const next = new Set(current); for (const item of items) next.add(item.step); return next; });
    setAnnouncement(`Falta: ${first.message}`);
    if (first.step !== step) goTo(first.step, first.field); else focusField(first.field);
  }, [focusField, goTo, step]);

  const next = () => {
    const missing = missingByStep.get(step) ?? [];
    if (missing.length) { showMissing(missing); return; }
    setAnnouncement("");
    if (step < 7) goTo((step + 1) as StepId);
  };

  const errorFor = useCallback((field: string) => {
    if (serverErrors[field]) return serverErrors[field];
    const item = evaluation.issues.find((candidate) => candidate.field === field);
    return item && attempted.has(item.step) ? item.message : undefined;
  }, [attempted, evaluation, serverErrors]);

  const [submitting, startSubmit] = useTransition();
  const [submitError, setSubmitError] = useState<{ message: string; codes?: string[] } | null>(null);
  /** Solo con los mínimos cumplidos. Si falta algo, lleva al primer campo. El servidor vuelve a revisar todo. */
  const submit = () => {
    if (!evaluation.canSubmit) { showMissing(evaluation.issues); return; }
    setSubmitError(null);
    startSubmit(async () => {
      await runSave();
      const form = new FormData();
      for (const [key] of ATTESTATIONS) if (latest.current.attestations[key]) form.set(key, "yes");
      const result = await submitListingForReviewAction(listingId, { status: "idle" }, form);
      if (result?.status === "error") setSubmitError({ message: listingActionErrorText(result) ?? "No pudimos enviarlo.", codes: result.readinessCodes });
    });
  };

  const saveAndExit = async () => {
    setMenuOpen(false);
    await runSave();
    router.push("/cuenta/anuncios");
  };

  const context: WizardContext = {
    ...data, draft, set, errorFor, photos, setPhotos, photoCount, evaluation, goTo, showMissing, runSave, step,
    onPhotoUploaded: () => router.refresh(), hydrated, submit, submitting, submitError, detectados, aplicarLectura,
  };
  const current = PUBLISH_STEPS[step - 1];
  const score = evaluation.completeness.score;
  const stepState = (id: StepId) => (missingByStep.get(id)?.length ? (attempted.has(id) || (visited.has(id) && id !== step) ? "missing" : "pending") : visited.has(id) || id < step ? "done" : "pending");

  const stepList = (
    <ol className="space-y-1">
      {PUBLISH_STEPS.map((item) => {
        const state = stepState(item.id);
        return (
          <li key={item.id}>
            <button type="button" onClick={() => goTo(item.id)} aria-current={item.id === step ? "step" : undefined}
              className={cn("flex min-h-12 w-full items-center gap-3 rounded-[0.75rem] px-3 text-left text-base transition-colors", focusRing,
                item.id === step ? "bg-hueso/8 text-hueso" : "text-arena hover:text-hueso")}>
              <span aria-hidden="true" className={cn("etiqueta grid size-7 shrink-0 place-items-center rounded-full border text-meta",
                item.id === step ? "border-hueso text-hueso" : state === "done" ? "border-exito/60 text-exito" : "border-linea-fuerte")}>
                {state === "done" && item.id !== step ? <Check className="size-3.5" /> : item.id}
              </span>
              <span className="min-w-0 flex-1 truncate">{item.title}</span>
              {state === "missing" ? <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2 rounded-full bg-peligro" /><span className="sr-only">Le falta información</span></span> : null}
            </button>
          </li>
        );
      })}
    </ol>
  );

  return (
    <DetectadosContext.Provider value={detectados}>
    <div data-asistente className="cromo-privado min-h-dvh bg-noche text-hueso">
      <header className="vidrio sticky top-0 z-40 border-b border-linea bg-[rgb(18_17_15/0.86)] pt-[env(safe-area-inset-top)] lg:top-19">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 pt-2 lg:px-8">
          <button type="button" onClick={() => setStepsOpen(true)} className={cn("etiqueta -ml-2 inline-flex min-h-12 items-center gap-1 rounded-full px-2 text-meta text-arena lg:pointer-events-none", focusRing)}
            aria-label={`Paso ${step} de 7: ${current.title}. Ver todos los pasos`}>
            Paso {step} de 7<ChevronDown className="size-4 lg:hidden" aria-hidden="true" />
          </button>
          <div className="ml-auto flex items-center gap-1">
            <ScoreRing score={score} size="sm" />
            <div className="relative">
              <button type="button" aria-label="Más opciones" aria-expanded={menuOpen} aria-haspopup="menu" onClick={() => setMenuOpen((open) => !open)}
                className={cn("grid size-12 place-items-center rounded-full text-hueso hover:bg-hueso/8", focusRing)}>
                <Ellipsis className="size-5" aria-hidden="true" />
              </button>
              {menuOpen ? (
                <>
                  <button type="button" aria-hidden="true" tabIndex={-1} className="fixed inset-0 z-40 cursor-default" onClick={() => setMenuOpen(false)} />
                  <div role="menu" className="absolute right-0 z-50 mt-1 w-60 overflow-hidden rounded-[0.875rem] border border-hueso/10 bg-tarjeta py-1.5 shadow-flotante">
                    <Link role="menuitem" href={`/cuenta/anuncios/${listingId}/vista-previa`} onClick={() => { setMenuOpen(false); void runSave(); }} className={cn("flex min-h-12 items-center px-4 text-base hover:bg-hueso/8", focusRing)}>Vista previa</Link>
                    <button role="menuitem" type="button" onClick={() => void saveAndExit()} className={cn("flex min-h-12 w-full items-center px-4 text-left text-base hover:bg-hueso/8", focusRing)}>Guardar y salir</button>
                    {data.canDelete ? <button role="menuitem" type="button" onClick={() => { setMenuOpen(false); setDeleteOpen(true); }} className={cn("flex min-h-12 w-full items-center border-t border-linea px-4 text-left text-base text-peligro hover:bg-hueso/8", focusRing)}>Eliminar borrador</button> : null}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
        <div className="mx-auto flex max-w-6xl items-end justify-between gap-3 px-4 pb-3 lg:px-8">
          <h1 className="titulo min-w-0 text-titulo-xs lg:hidden">{current.title}</h1>
          <p className="ayuda ml-auto shrink-0 pb-1 text-right" role="status" aria-live="polite">{savedLabel(save, now)}</p>
        </div>
        <div className="h-0.5 bg-linea" aria-hidden="true">
          <div className="h-full bg-acento transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(step / 7) * 100}%` }} />
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 pt-6 pb-[calc(8rem+env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-14 lg:px-8 lg:pt-10 lg:pb-16">
        <nav aria-label="Pasos" className="hidden lg:sticky lg:top-44 lg:block lg:self-start">
          {stepList}
          <button type="button" onClick={() => void saveAndExit()} className={cn("mt-6 min-h-12 px-3 text-nota text-arena underline underline-offset-4 hover:text-hueso", focusRing)}>Guardar y salir</button>
        </nav>

        <main className="min-w-0 max-w-2xl">
          <h1 className="titulo hidden text-titulo-m lg:block">{current.title}</h1>
          <p className="sr-only" role="alert">{announcement}</p>
          {announcement && missingByStep.get(step)?.length ? (
            <p className="mb-5 flex items-start gap-2.5 rounded-[0.75rem] border border-peligro/40 bg-peligro-suave px-4 py-3 text-nota text-hueso lg:mt-6" aria-hidden="true">
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-peligro" />{announcement}
            </p>
          ) : null}
          <div className="lg:mt-8">
            {step === 1 ? <StepAuto ctx={context} /> : null}
            {step === 2 ? <StepPhotos ctx={context} /> : null}
            {step === 3 ? <StepStory ctx={context} /> : null}
            {step === 4 ? <StepMaintenance ctx={context} /> : null}
            {step === 5 ? <StepDetails ctx={context} /> : null}
            {step === 6 ? <StepDocuments ctx={context} /> : null}
            {step === 7 ? <StepReview ctx={context} missingByStep={missingByStep} /> : null}
          </div>

          <div className={cn(
            "fixed inset-x-0 bottom-0 z-40 border-t border-linea bg-[rgb(18_17_15/0.94)] px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md transition-transform duration-200 motion-reduce:transition-none",
            "lg:sticky lg:mt-12 lg:rounded-[1rem] lg:border lg:px-4 lg:pb-3",
            keyboardOpen && "pointer-events-none translate-y-full lg:pointer-events-auto lg:translate-y-0",
          )} data-barra-pasos>
            <div className="mx-auto flex max-w-2xl gap-3">
              <button type="button" onClick={() => step > 1 && goTo((step - 1) as StepId)} disabled={step === 1} className={cn(secondaryButton, "w-28 shrink-0 disabled:opacity-40")}>
                <ChevronLeft className="size-5" aria-hidden="true" />Atrás
              </button>
              {step < 7
                ? <button type="button" onClick={next} className={primaryButton}>Siguiente<ChevronRight className="size-5" aria-hidden="true" /></button>
                : (
                  <button type="button" aria-disabled={submitting || undefined} aria-describedby={evaluation.canSubmit ? undefined : "enviar-ayuda"} onClick={submit}
                    className={cn(primaryButton, (!evaluation.canSubmit || submitting) && "bg-hueso/35 hover:bg-hueso/35")}>
                    {submitting ? "Enviando…" : "Enviar a revisión"}
                  </button>
                )}
            </div>
          </div>
        </main>
      </div>

      <BottomSheet open={stepsOpen} onOpenChange={setStepsOpen} title="Pasos" description={`Tu ficha está al ${score} %. Puedes ir a cualquier paso.`}>
        {stepList}
        <button type="button" onClick={() => void saveAndExit()} className={cn(secondaryButton, "mt-5 w-full")}>Guardar y salir</button>
      </BottomSheet>

      {data.canDelete ? <DeleteDraftDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} listingId={listingId} /> : null}
    </div>
    </DetectadosContext.Provider>
  );
}

function DeleteDraftDialog({ open, onClose, listingId }: { open: boolean; onClose: () => void; listingId: string }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const confirmed = text.trim() === "ELIMINAR";
  const remove = () => startTransition(async () => {
    const form = new FormData();
    form.set("confirm_delete", "yes");
    forgetPublishExtras(listingId);
    const result = await deleteDraftAction(listingId, { status: "idle" }, form);
    if (result?.status === "error") setError(result.message ?? "No pudimos eliminarlo.");
  });
  return (
    <Modal open={open} onClose={() => { setText(""); setError(""); onClose(); }} title="Eliminar borrador"
      description="Se borran los datos y todas las fotos. No se puede deshacer."
      footer={<button type="button" disabled={!confirmed || pending} onClick={remove} className={cn(primaryButton, "flex-none bg-peligro text-noche hover:bg-peligro/90 disabled:bg-peligro/30")}>{pending ? "Eliminando…" : "Eliminar borrador"}</button>}>
      <label className="block text-nota text-hueso" htmlFor="confirmar-eliminar">Escribe <span className="etiqueta text-peligro">ELIMINAR</span> para confirmar.</label>
      <input id="confirmar-eliminar" value={text} onChange={(event) => setText(event.target.value)} autoComplete="off" autoCapitalize="characters" enterKeyHint="done" className={cn(control, "mt-2")} />
      {error ? <p role="alert" className="mt-3 text-nota text-peligro">{error}</p> : null}
    </Modal>
  );
}
