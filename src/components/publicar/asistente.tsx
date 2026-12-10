"use client";

import { Camera, ChevronLeft, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { submitListingForReviewAction } from "@/app/cuenta/anuncios/actions";
import { autosavePublishDraftAction } from "@/app/cuenta/anuncios/publish-actions";
import type { Detectados } from "@/components/publish/detectado";
import { usePhotoUploads } from "@/components/publish/use-photo-uploads";
import type { AvisoCalidad } from "@/lib/captura/calidad";
import { esToma } from "@/lib/captura/tomas";
import type { WizardData, WizardPhoto } from "@/components/publish/types";
import { focusRing } from "@/components/ui/styles";
import { ATTESTATIONS, evaluatePublishDraft, type PublishDraft } from "@/lib/br28-draft";
import { CAMPO_DE_PATCH, lecturaABorrador, type CampoFicha } from "@/lib/captura/a-br28";
import { captureMetaField } from "@/lib/captura/contrato-br30";
import { leer, LECTOR_VERSION } from "@/lib/captura/lector";
import { lecturaExtra } from "@/lib/publicar/lectura-extra";
import { anterior, esTarjeta, PASO_DE, SECCIONES, siguiente, tarjeta, TARJETA_DE_PASO, type Condiciones, type TarjetaId } from "@/lib/publicar/tarjetas";
import { extrasFromDraft, mergeExtras, readPublishExtras, writePublishExtras } from "@/lib/publish-local";
import { listingActionErrorText } from "@/lib/seller-access";
import { cn } from "@/lib/utils";
import { botonPrimario, botonTexto } from "./piezas";
import { TarjetaBasico, TarjetaCuenta, TarjetaEntendimos, TarjetaHola, TarjetaTecnica } from "./tarjetas-auto";
import { FichaLateral } from "./ficha-lateral";
import { useResolverMunicipio } from "./use-resolver-municipio";
import { TarjetaEtiquetar, TarjetaFotos } from "./tarjetas-fotos";
import { TarjetaEquipo, TarjetaEstado, TarjetaHistoria, TarjetaPapeles, TarjetaRevisar, TarjetaServicios } from "./tarjetas-ficha";
import type { Asistente, Guardado } from "./tipos";

const nada = () => () => {};
const BASICO = new Set(["brand", "model", "year", "mileage", "price", "location"]);
const reducido = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Asistente de publicar v2 (prototipo aprobado: docs/design/publicar-v2/prototipo.html). Una tarjeta a la vez, con la
 * mini ficha viva arriba y la acción fija abajo. El borrador, el autoguardado, DETECTADO, el puntaje y el envío son
 * los de BR-28/BR-30; solo cambia la interfaz.
 */
export function AsistentePublicar({ data, tarjetaInicial }: { data: WizardData; tarjetaInicial?: string }) {
  const router = useRouter();
  const { listingId } = data;
  const [draft, setDraft] = useState<PublishDraft>(data.draft);
  const [photos, setPhotos] = useState<WizardPhoto[]>(data.photos);
  const [detectados, setDetectados] = useState<Detectados>({});
  const [texto, setTexto] = useState("");
  const [leido, setLeido] = useState(false);
  const [notas, setNotas] = useState<string[]>([]);
  const [forzarBasico, setForzarBasico] = useState(false);
  const [guardado, setGuardado] = useState<Guardado>({ estado: "idle" });
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<string | null>(null);

  // Tarjeta actual y la pila para «Atrás».
  const empezar = (): TarjetaId => {
    if (esTarjeta(tarjetaInicial)) return tarjetaInicial;
    const vacio = !data.draft.brandId && !data.draft.customBrand && !data.draft.story && !data.photos.length;
    return vacio ? "hola" : TARJETA_DE_PASO[data.initialStep] ?? "revisar";
  };
  const [actual, setActual] = useState<TarjetaId>(empezar);
  const [saliendo, setSaliendo] = useState(false);
  const [etiquetando, setEtiquetando] = useState<string | null>(null);

  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(draft);
  const saveRef = useRef<() => Promise<boolean>>(async () => true);
  const stepRef = useRef(PASO_DE[actual]);
  useEffect(() => { latest.current = draft; }, [draft]);

  // Lo que vive en el navegador se aplica en el primer render del cliente, para no desajustar la hidratación.
  const extrasRaw = useSyncExternalStore(nada, () => window.localStorage.getItem(`drvn:publicar:${listingId}`) ?? "", () => null);
  const hydrated = extrasRaw !== null;
  const [merged, setMerged] = useState(false);
  if (hydrated && !merged) {
    setMerged(true);
    const extras = readPublishExtras(listingId);
    setDraft((current) => mergeExtras(current, extras));
    setDetectados((extras.detectados ?? {}) as Detectados);
    if (!tarjetaInicial && esTarjeta(extras.tarjeta) && extras.tarjeta !== "etiquetar") setActual(extras.tarjeta);
  }

  // Las fotos llegan otra vez del servidor después de subir, ordenar o quitar.
  const firma = data.photos.map((photo) => `${photo.id}:${photo.isCover}:${photo.deletionPending}:${photo.shot ?? ""}`).join("|");
  const [sincronizadas, setSincronizadas] = useState(firma);
  if (firma !== sincronizadas) { setSincronizadas(firma); setPhotos(data.photos); }

  const visibles = useMemo(() => photos.filter((photo) => !photo.deletionPending), [photos]);
  const photoCount = visibles.length;
  const shotKey = visibles.map((photo) => photo.shot ?? "").join(",");
  const shots = useMemo(() => shotKey.split(",").filter(Boolean), [shotKey]);
  const taxonomy = useMemo(() => {
    const customBrand = draft.customBrand.trim().length > 0;
    const brand = customBrand || data.brands.some((item) => item.id === draft.brandId);
    const model = draft.customModel.trim().length > 0 || (!customBrand && data.models.some((item) => item.id === draft.modelId && item.brand_id === draft.brandId));
    return { brand, model };
  }, [draft.customBrand, draft.customModel, draft.brandId, draft.modelId, data.brands, data.models]);
  const evaluation = useMemo(
    () => evaluatePublishDraft(draft, { photoCount, shots, hasPublicUsername: data.hasPublicUsername, weights: data.weights, taxonomy, hasVerifiedVideo: data.video?.status === "ready" }),
    [draft, photoCount, shots, data.hasPublicUsername, data.weights, taxonomy, data.video],
  );

  /** Guarda si hay cambios. Si la red falla, reintenta solo cada 5 s. */
  const runSave = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (!dirty.current) return true;
    dirty.current = false;
    setGuardado({ estado: "guardando" });
    const retry = () => { dirty.current = true; timer.current = setTimeout(() => void saveRef.current(), 5000); };
    try {
      const extras = readPublishExtras(listingId);
      const meta = extras.leidos || extras.captura ? captureMetaField({
        lector_version: LECTOR_VERSION,
        campos_detectados: extras.leidos ?? {},
        campos_corregidos: extras.corregidos ?? [],
        tomas_por_camara: extras.captura?.tomasPorCamara ?? 0,
        tomas_etiquetadas_a_mano: extras.captura?.tomasAMano ?? 0,
      }) : undefined;
      const result = await autosavePublishDraftAction(listingId, latest.current, stepRef.current, meta);
      if (result.ok) { setServerErrors({}); setGuardado({ estado: "guardado", at: Date.now() }); return true; }
      setServerErrors(result.fieldErrors ?? {});
      setGuardado({ estado: "error", mensaje: result.code === "invalid" ? "No se guardó: revisa el campo marcado." : result.message });
      if (result.code === "unknown") retry();
      return false;
    } catch {
      setGuardado({ estado: "error", mensaje: "Sin conexión. Reintentando…" });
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

  /** Cambio del vendedor: un campo leído del texto que se edita deja de estar marcado y cuenta como corregido. */
  const set = useCallback((patch: Partial<PublishDraft>, opciones?: { conservarDetectados?: boolean }) => {
    if (opciones?.conservarDetectados) { apply(patch); return; }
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

  /** «Cuéntanos de tu auto»: el lector llena solo lo vacío y marca lo que llenó. El texto no se guarda. */
  const leerTexto = useCallback(() => {
    if (texto.trim().length <= 15) return;
    const lectura = leer(texto);
    const base = lecturaABorrador(lectura, latest.current, { brands: data.brands, models: data.models });
    const extra = lecturaExtra(lectura, texto, latest.current, base, latest.current.seatMaterial);
    const patch = { ...base.patch, ...extra.patch, ...(extra.asientos ? { seatMaterial: extra.asientos } : {}) };
    const nuevos = { ...base.detectados, ...extra.detectados } as Detectados;
    if (extra.patch.interiorColor === "") delete nuevos.interiorColor;
    setDetectados((current) => {
      const next = { ...current, ...nuevos };
      const extras = readPublishExtras(listingId);
      const leidos = Object.fromEntries(Object.entries(nuevos).filter(([campo]) => campo !== "story").map(([campo, item]) => [campo, item!.valor.slice(0, 120)]));
      writePublishExtras(listingId, { detectados: next, leidos: { ...(extras.leidos ?? {}), ...leidos } });
      return next;
    });
    if (Object.keys(patch).length) apply(patch);
    setNotas(base.notas.filter((nota) => !/^Dueños/.test(nota)));
    setLeido(true);
    return Object.keys(nuevos).length;
  }, [apply, data.brands, data.models, listingId, texto]);

  // ---------- navegación ----------
  const faltaBasico = evaluation.issues.some((item) => BASICO.has(item.field) || item.key === "brand" || item.key === "model");
  const condiciones: Condiciones = { hayDetectados: leido && Object.keys(detectados).length > 0, faltaBasico, forzarBasico };
  const escena = useRef<HTMLDivElement>(null);

  const mover = useCallback((destino: TarjetaId) => {
    const cambiar = () => {
      setActual(destino);
      setSaliendo(false);
      stepRef.current = PASO_DE[destino];
      dirty.current = true;
      writePublishExtras(listingId, { tarjeta: destino });
      void runSave();
      window.scrollTo({ top: 0 });
      requestAnimationFrame(() => escena.current?.focus({ preventScroll: true }));
    };
    if (reducido()) cambiar();
    else { setSaliendo(true); setTimeout(cambiar, 200); }
  }, [listingId, runSave]);

  const ir = useCallback((destino: TarjetaId) => {
    if (destino === "basico") setForzarBasico(true);
    mover(destino);
  }, [mover]);

  const sinToma = visibles.filter((photo) => photo.url && !photo.shot);
  const abrirEtiquetador = useCallback((id?: string) => {
    const primera = id ?? sinToma[0]?.id ?? visibles[0]?.id;
    if (!primera) return;
    setEtiquetando(primera);
    mover("etiquetar");
  }, [mover, sinToma, visibles]);

  // Subidas: viven aquí para que sigan aunque se cambie de tarjeta. Al terminar un lote con fotos sin toma, se etiqueta.
  const [loteSinToma, setLoteSinToma] = useState<string[]>([]);
  const onUploaded = useCallback((mediaId: string, shot: string | undefined, avisos: AvisoCalidad[]) => {
    const extras = readPublishExtras(listingId);
    writePublishExtras(listingId, {
      calidad: avisos.length ? { ...(extras.calidad ?? {}), [mediaId]: avisos } : extras.calidad,
      captura: shot ? { tomasPorCamara: (extras.captura?.tomasPorCamara ?? 0) + 1, tomasAMano: extras.captura?.tomasAMano ?? 0 } : extras.captura,
    });
    if (!esToma(shot)) setLoteSinToma((list) => [...list, mediaId]);
    router.refresh();
  }, [listingId, router]);
  const uploads = usePhotoUploads({ listingId, onUploaded });
  const pendienteEtiquetar = !uploads.progreso && actual === "fotos" ? loteSinToma.find((id) => visibles.some((photo) => photo.id === id && photo.url && !photo.shot)) : undefined;
  useEffect(() => {
    if (!pendienteEtiquetar) return;
    const t = setTimeout(() => { setLoteSinToma([]); setEtiquetando(pendienteEtiquetar); mover("etiquetar"); }, 400);
    return () => clearTimeout(t);
  }, [pendienteEtiquetar, mover]);

  const [enviando, startEnviar] = useTransition();
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const enviar = () => {
    if (!evaluation.canSubmit) { setToast("Completa lo marcado para enviar"); return; }
    setErrorEnvio(null);
    startEnviar(async () => {
      await runSave();
      const form = new FormData();
      for (const [key] of ATTESTATIONS) if (latest.current.attestations[key]) form.set(key, "yes");
      const result = await submitListingForReviewAction(listingId, { status: "idle" }, form);
      if (result?.status === "error") setErrorEnvio(listingActionErrorText(result) ?? "No pudimos enviarlo.");
    });
  };

  const principal = () => {
    // leerTexto devuelve cuántos datos encontró: el estado y el navegador se actualizan después de este clic.
    const leidos = actual === "cuenta" ? leerTexto() ?? 0 : 0;
    if (actual === "fotos" && sinToma.length) { abrirEtiquetador(); return; }
    if (actual === "etiquetar") { avanzarEtiquetador(); return; }
    if (actual === "revisar") { enviar(); return; }
    if (actual === "basico") setForzarBasico(false);
    const despues = actual === "cuenta"
      ? siguiente(actual, { ...condiciones, hayDetectados: leidos > 0 || condiciones.hayDetectados })
      : siguiente(actual, condiciones);
    mover(despues);
  };
  const saltar = () => {
    if (actual === "etiquetar") { mover("fotos"); return; }
    if (actual === "basico") setForzarBasico(false);
    mover(siguiente(actual, condiciones));
  };
  // «Atrás» sigue el flujo, no el historial: siempre la tarjeta anterior (las condicionales solo si aplican).
  const previa = anterior(actual, condiciones);
  const atras = () => { if (previa) mover(previa); };

  /** Etiquetador: la siguiente foto sin toma; si ya no hay, de vuelta a Fotos. */
  function avanzarEtiquetador(recienEtiquetada?: string) {
    const pendientes = visibles.filter((photo) => photo.url && photo.id !== recienEtiquetada && photo.id !== etiquetando && !photo.shot);
    if (!pendientes.length) { mover("fotos"); return; }
    setEtiquetando(pendientes[0].id);
  }

  const salir = async () => { await runSave(); router.push("/cuenta/anuncios"); };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => { if (dirty.current) event.preventDefault(); };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, []);

  const candidatosMunicipio = useResolverMunicipio(draft, set);
  const ctx: Asistente = {
    data, draft, set, detectados, texto, setTexto, notas, leido,
    photos, visibles, setPhotos, uploads, runSave, evaluation, serverErrors, candidatosMunicipio,
    ir, abrirEtiquetador, etiquetando, setEtiquetando, avanzarEtiquetador, actual, hydrated,
    enviando, errorEnvio, setToast,
  };

  const def = tarjeta(actual);
  // Mientras suben fotos no se avanza: al seguir se perdería el estado del lote y quedarían tomas sin etiquetar.
  const subiendoFotos = actual === "fotos" && Boolean(uploads.progreso);
  const sigHabilitado = !(actual === "etiquetar" && !etiquetando) && !subiendoFotos;
  const textoBoton = actual === "cuenta" && texto.trim().length > 15 ? "Leer y seguir" : actual === "revisar" && enviando ? "Enviando…" : def.boton;

  return (
    <div data-asistente className="cromo-privado min-h-dvh bg-noche text-hueso">
      {/* Móvil: una columna. Escritorio (≥1024 px): tarjeta de ~600 px a la izquierda y «Tu ficha» fija a la derecha. */}
      <div className="mx-auto min-h-dvh max-w-[32.5rem] pb-[calc(6rem+env(safe-area-inset-bottom))] lg:grid lg:max-w-[78rem] lg:grid-cols-[37.5rem_minmax(0,1fr)] lg:gap-12 lg:px-8">
      <div className="flex min-h-dvh flex-col lg:min-h-0">
        <header className="sticky top-0 z-30 lg:top-19 bg-linear-to-b from-noche from-78% to-noche/0 px-4.5 pt-[calc(0.625rem+env(safe-area-inset-top))] pb-3.5">
          <div className="flex items-center gap-2.5">
            <button type="button" onClick={atras} aria-label="Atrás" className={cn("grid size-10 place-items-center rounded-full text-arena hover:text-hueso", focusRing, !previa && "invisible")}>
              <ChevronLeft className="size-5.5" aria-hidden="true" />
            </button>
            <ol aria-label={`Sección ${Math.max(0, def.seccion) + 1} de ${SECCIONES.length}: ${def.seccion >= 0 ? SECCIONES[def.seccion as number] : "Bienvenida"}`} className="flex flex-1 gap-1">
              {SECCIONES.map((nombre, index) => (
                <li key={nombre} aria-hidden="true" className={cn("h-0.75 flex-1 rounded-sm transition-colors duration-400 motion-reduce:transition-none", index <= def.seccion ? "bg-acento" : "bg-hueso/12")} />
              ))}
            </ol>
            <button type="button" onClick={() => void salir()} aria-label="Guardar y salir" className={cn("grid size-10 place-items-center rounded-full text-arena hover:text-hueso", focusRing)}>
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <div className="lg:hidden"><MiniFicha ctx={ctx} onClick={() => mover("revisar")} /></div>
          <p className="ayuda mt-1.5 text-right" role="status" aria-live="polite">{textoGuardado(guardado)}</p>
        </header>

        <main ref={escena} tabIndex={-1} className="relative flex-1 px-5.5 pt-1 outline-none">
          <div key={actual} className={saliendo ? "tarjeta-sale" : "tarjeta-entra"}>
            {actual === "hola" ? <TarjetaHola /> : null}
            {actual === "cuenta" ? <TarjetaCuenta ctx={ctx} /> : null}
            {actual === "entendimos" ? <TarjetaEntendimos ctx={ctx} /> : null}
            {actual === "fotos" ? <TarjetaFotos ctx={ctx} /> : null}
            {actual === "etiquetar" ? <TarjetaEtiquetar ctx={ctx} /> : null}
            {actual === "basico" ? <TarjetaBasico ctx={ctx} /> : null}
            {actual === "tecnica" ? <TarjetaTecnica ctx={ctx} /> : null}
            {actual === "historia" ? <TarjetaHistoria ctx={ctx} /> : null}
            {actual === "estado" ? <TarjetaEstado ctx={ctx} /> : null}
            {actual === "equipo" ? <TarjetaEquipo ctx={ctx} /> : null}
            {actual === "servicios" ? <TarjetaServicios ctx={ctx} /> : null}
            {actual === "papeles" ? <TarjetaPapeles ctx={ctx} /> : null}
            {actual === "revisar" ? <TarjetaRevisar ctx={ctx} /> : null}
          </div>
        </main>
      </div>
      <div className="hidden lg:block">
        <div className="sticky top-24 pt-4 pb-8"><FichaLateral ctx={ctx} /></div>
      </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 bg-linear-to-b from-noche/0 to-noche to-30% px-4.5 pt-5.5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-[30.25rem] lg:max-w-[78rem] lg:px-8">
        {subiendoFotos && uploads.progreso ? <p id="espera-fotos" className="mb-2 text-center text-nota text-arena lg:w-[37.5rem]">Espera a que terminen de subir ({uploads.progreso.actual} de {uploads.progreso.total}).</p> : null}
        <div className="flex items-center gap-2.5 lg:w-[37.5rem] lg:px-5.5">
          {def.saltar ? <button type="button" onClick={saltar} className={botonTexto}>{def.saltar}</button> : null}
          <button type="button" onClick={principal} disabled={!sigHabilitado || (actual === "revisar" && enviando)}
            aria-describedby={subiendoFotos ? "espera-fotos" : actual === "revisar" && !evaluation.canSubmit ? "faltan-titulo" : undefined}
            className={cn(botonPrimario, "flex-1", actual === "revisar" && !evaluation.canSubmit && "opacity-60")}>
            {textoBoton}
          </button>
        </div>
        </div>
      </div>

      {toast ? <p role="status" className="tarjeta-entra fixed inset-x-0 bottom-28 z-50 mx-auto w-max max-w-[90vw] rounded-full bg-hueso px-4.5 py-3 text-sm text-noche">{toast}</p> : null}
    </div>
  );
}

function textoGuardado(g: Guardado) {
  if (g.estado === "guardando") return "Guardando…";
  if (g.estado === "error") return g.mensaje ?? "No se guardó. Reintentando…";
  if (g.estado === "guardado") return "Guardado";
  return "Se guarda mientras avanzas";
}

/** Mini ficha viva: portada, título, precio · km · fotos y el anillo de puntaje, que pulsa cuando algo cambia. */
function MiniFicha({ ctx, onClick }: { ctx: Asistente; onClick: () => void }) {
  const { draft, data, visibles, evaluation } = ctx;
  const portada = visibles.find((photo) => photo.isCover && photo.url) ?? visibles.find((photo) => photo.url);
  const titulo = tituloDe(ctx);
  const sub = [
    draft.priceMxn ? `$${draft.priceMxn.toLocaleString("es-MX")}` : "",
    draft.mileage !== null ? `${draft.mileage.toLocaleString("es-MX")} ${draft.mileageUnit === "mi" ? "millas" : "km"}` : "",
    visibles.length ? `${visibles.length} ${visibles.length === 1 ? "foto" : "fotos"}` : "",
  ].filter(Boolean).join(" · ");
  const score = evaluation.completeness.score;
  const firma = `${titulo}|${sub}|${score}|${portada?.id ?? ""}`;
  const [previa, setPrevia] = useState(firma);
  const [pulso, setPulso] = useState(false);
  if (firma !== previa) { setPrevia(firma); setPulso(true); }
  useEffect(() => {
    if (!pulso) return;
    const t = setTimeout(() => setPulso(false), 700);
    return () => clearTimeout(t);
  }, [pulso]);
  void data;
  return (
    <button type="button" onClick={onClick} aria-label={`Ver ficha: ${titulo || "Tu auto"}, ${score} de 100`}
      className={cn("mt-3 flex w-full items-center gap-3 rounded-2xl border bg-[#171512] py-2 pr-3 pl-2 text-left transition-colors duration-500 motion-reduce:transition-none", focusRing,
        pulso ? "border-acento/60" : "border-linea")}>
      <span className="grid h-10.5 w-14 shrink-0 place-items-center overflow-hidden rounded-[0.625rem] bg-tarjeta text-tabaco">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {portada?.url ? <img src={portada.url} alt="" className="size-full object-cover" /> : <Camera className="size-5.5" aria-hidden="true" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.9375rem] font-medium">{titulo || "Tu auto"}</span>
        <span className="etiqueta block truncate text-meta text-arena">{sub || "Se arma con tus respuestas"}</span>
      </span>
      <span aria-hidden="true" className={cn("relative grid size-10 shrink-0 place-items-center rounded-full transition-transform duration-300 motion-reduce:transition-none", pulso && "scale-110")}
        style={{ background: `conic-gradient(var(--color-acento) ${score * 3.6}deg, rgb(236 230 218 / 0.12) 0)` }}>
        <span className="absolute inset-1 rounded-full bg-[#171512]" />
        <span className="etiqueta relative text-meta font-medium">{score}</span>
      </span>
    </button>
  );
}

export function tituloDe(ctx: Pick<Asistente, "draft" | "data">) {
  const { draft, data } = ctx;
  const marca = draft.customBrand || data.brands.find((item) => item.id === draft.brandId)?.name || "";
  const modelo = draft.customModel || data.models.find((item) => item.id === draft.modelId)?.name || "";
  return [draft.year, marca, modelo, draft.variant].filter(Boolean).join(" ");
}

