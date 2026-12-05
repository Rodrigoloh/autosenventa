"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { focusRing } from "@/components/ui/styles";
import { APPLICATION_LIMITS, SELLER_ERROR_TEXT, type SellerError } from "@/lib/seller-access";
import { createMockSellerAccess, type MockSellerScenario } from "@/lib/seller-access-mock";
import { cn } from "@/lib/utils";

const label = "etiqueta mb-2 block text-meta text-tabaco";
const field = "h-11 w-full rounded-[0.625rem] border border-hueso/14 bg-carbon px-3.5 text-cuerpo text-hueso placeholder:text-tabaco focus:border-hueso/40 focus:outline-none";

/** Estado después de enviar o cuando ya hay una solicitud en revisión. */
export function ApplicationPending() {
  return (
    <div role="status" className="rounded-[1rem] border border-hueso/10 bg-tarjeta p-6">
      <p className="antetitulo text-acento">Solicitud enviada</p>
      <p className="titulo mt-3 text-titulo-xs">Recibimos tu solicitud; te avisamos al aprobarla.</p>
      <p className="mt-3 text-arena">Mientras tanto puedes explorar el catálogo. Si alguien te da una invitación, puedes canjearla abajo.</p>
    </div>
  );
}

/** «Solicita publicar tu auto»: marca, modelo, año, ciudad, una foto y por qué es especial. */
export function ApplicationForm({ scenario }: { scenario: MockSellerScenario }) {
  const adapter = useMemo(() => createMockSellerAccess(scenario), [scenario]);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<SellerError | null>(null);
  const [busy, setBusy] = useState(false);
  const [description, setDescription] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState("");
  if (sent) return <ApplicationPending />;

  return (
    <form noValidate className="grid gap-5" onSubmit={async (event) => {
      event.preventDefault();
      setBusy(true); setError(null);
      const result = await adapter.applyToSell(new FormData(event.currentTarget));
      setBusy(false);
      if (result.ok) setSent(true); else setError(result.code);
    }}>
      <div className="grid gap-5 sm:grid-cols-2">
        <label><span className={label}>Marca</span><input name="brand" required maxLength={80} autoComplete="off" placeholder="Datsun" className={field} /></label>
        <label><span className={label}>Modelo</span><input name="model" required maxLength={80} autoComplete="off" placeholder="240Z" className={field} /></label>
        <label><span className={label}>Año</span><input name="year" required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} placeholder="1972" className={field} /></label>
        <label><span className={label}>Ciudad</span><input name="city" required maxLength={100} placeholder="Saltillo, Coahuila" className={field} /></label>
      </div>
      <label>
        <span className={label}>Una foto del auto</span>
        <span className="flex items-center gap-4">
          <span className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-[0.75rem] border border-dashed border-hueso/20 bg-carbon">
            {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local */}
            {preview ? <img src={preview} alt="" className="size-full object-cover" /> : <span className="etiqueta text-meta text-tabaco">Foto</span>}
          </span>
          {/* Botón propio: el control nativo muestra su texto en el idioma del navegador. */}
          <input name="photo" type="file" required accept="image/jpeg,image/png,image/webp" className="peer sr-only"
            onChange={(event) => { const file = event.target.files?.[0]; setPreview(file ? URL.createObjectURL(file) : null); setPhotoName(file?.name ?? ""); }} />
          <span className="inline-flex h-10 cursor-pointer items-center rounded-full border border-hueso/16 px-4 text-nota text-hueso peer-focus-visible:outline-2 peer-focus-visible:outline-hueso hover:border-hueso/40">
            {photoName ? "Cambiar foto" : "Elegir foto"}
          </span>
          {photoName ? <span className="min-w-0 truncate text-nota text-arena">{photoName}</span> : null}
        </span>
        <span className="mt-2 block text-nota text-tabaco">JPG, PNG o WebP de hasta 4 MB.</span>
      </label>
      <label>
        <span className={label}>Por qué es especial</span>
        <textarea name="description" required rows={4} maxLength={APPLICATION_LIMITS.descriptionMax} value={description} onChange={(event) => setDescription(event.target.value)}
          placeholder="Su historia, lo que se le ha hecho y por qué vale la pena."
          className={cn(field, "h-auto py-3")} />
        <span className={cn("mt-2 block text-nota", description.trim().length < APPLICATION_LIMITS.descriptionMin ? "text-tabaco" : "text-arena")}>
          {description.trim().length < APPLICATION_LIMITS.descriptionMin ? `Mínimo ${APPLICATION_LIMITS.descriptionMin} caracteres.` : `${description.length} / ${APPLICATION_LIMITS.descriptionMax}`}
        </span>
      </label>
      {error ? <p role="alert" className="text-nota text-peligro">{SELLER_ERROR_TEXT[error]}</p> : null}
      <div><button disabled={busy} className={buttonVariants({ size: "lg" })}>{busy ? "Enviando…" : "Enviar solicitud"}</button></div>
    </form>
  );
}

/** Canje de invitación con código. `initialCode` llena el campo desde /invitacion/[codigo]. */
export function RedeemInvite({ scenario, initialCode = "", compact = false }: { scenario: MockSellerScenario; initialCode?: string; compact?: boolean }) {
  const adapter = useMemo(() => createMockSellerAccess(scenario), [scenario]);
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState<SellerError | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  if (done) {
    return (
      <div role="status" className="rounded-[1rem] border border-hueso/10 bg-tarjeta p-6">
        <p className="flex items-center gap-2 text-hueso"><Check className="size-4 text-acento" aria-hidden="true" />Listo: tu cuenta ya puede publicar.</p>
        <button type="button" onClick={() => router.push("/cuenta/anuncios/nuevo")} className={cn(buttonVariants(), "mt-5")}>Publicar mi auto</button>
      </div>
    );
  }
  return (
    <form noValidate className="grid gap-3" onSubmit={async (event) => {
      event.preventDefault();
      setBusy(true); setError(null);
      const result = await adapter.redeemSellerInvite(code);
      setBusy(false);
      if (result.ok) setDone(true); else setError(result.code);
    }}>
      <label htmlFor="codigo-invitacion" className={cn(label, compact && "sr-only")}>Código de invitación</label>
      <div className="flex flex-wrap gap-2.5">
        <input id="codigo-invitacion" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="DRVN-XXXX-XXXX" autoComplete="off" spellCheck={false}
          className={cn(field, "etiqueta max-w-xs flex-1 tracking-[0.12em]")} />
        <button disabled={busy || !code.trim()} className={cn(buttonVariants({ variant: "secondary" }), focusRing)}>{busy ? "Canjeando…" : "Canjear"}</button>
      </div>
      {error ? <p role="alert" className="text-nota text-peligro">{SELLER_ERROR_TEXT[error]}</p> : null}
    </form>
  );
}
