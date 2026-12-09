"use client";
/* eslint-disable @next/next/no-img-element -- variantes ya dimensionadas y vistas previas locales */

import { Pencil } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Lightbox } from "@/components/ui/dialog";
import { focusRing } from "@/components/ui/styles";
import { checkProfileImage, type ProfileImageKind, type ProfileOwnerAdapter } from "@/lib/public-profile";
import { cn } from "@/lib/utils";
import { ImageCropper } from "./image-cropper";
import { ERROR_TEXT, IMAGE } from "./profile-editor";

/**
 * Foto de perfil o portada editable en su lugar (Mi cuenta): un lápiz pequeño encima; al tocar la imagen se abre en
 * grande con «Cambiar» (recorte en el navegador) y «Quitar». Sin campos de formulario aparte.
 */
export function ImagenEditable({ kind, adapter, own, shown, onSaved, children, className }: {
  kind: ProfileImageKind;
  adapter: ProfileOwnerAdapter;
  /** La imagen propia (la que se puede quitar); null si no ha subido una. */
  own: string | null;
  /** Lo que se ve en grande: la propia o, en la portada, la de su anuncio más reciente. */
  shown: string | null;
  onSaved?: () => void;
  children: ReactNode;
  className?: string;
}) {
  const config = IMAGE[kind];
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [removed, setRemoved] = useState(false);
  const actual = preview ?? (removed ? null : own);
  const grande = actual ?? (kind === "cover" && !removed ? shown : null);

  const close = () => { setOpen(false); setFile(null); setStatus(null); };
  const upload = async (blob: Blob, url: string) => {
    setFile(null); setStatus(null);
    const tooLarge = checkProfileImage(blob);
    if (tooLarge) { URL.revokeObjectURL(url); setStatus({ tone: "error", text: ERROR_TEXT[tooLarge] }); return; }
    setBusy(true);
    const result = await adapter.uploadImage(kind, blob);
    setBusy(false);
    if (result.ok) { setPreview(url); setRemoved(false); setStatus({ tone: "ok", text: "Listo." }); onSaved?.(); }
    else setStatus({ tone: "error", text: ERROR_TEXT[result.error] });
  };
  const remove = async () => {
    setBusy(true); setStatus(null);
    const result = await adapter.removeImage(kind);
    setBusy(false);
    if (result.ok) { setPreview(null); setRemoved(true); setStatus({ tone: "ok", text: "Quitada." }); onSaved?.(); }
    else setStatus({ tone: "error", text: ERROR_TEXT[result.error] });
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`${config.title}: ver en grande, cambiar o quitar`}
        className={cn("group relative block", focusRing, className)}>
        {children}
        <span aria-hidden="true" className={cn("absolute grid size-8 place-items-center rounded-full bg-noche/80 text-hueso ring-1 ring-hueso/25 backdrop-blur-sm transition-colors group-hover:bg-noche",
          kind === "avatar" ? "right-0 bottom-0" : "top-3 right-3")}>
          <Pencil className="size-3.5" />
        </span>
      </button>

      <Lightbox open={open} onClose={close} title={config.title} description={config.hint}
        footer={file ? undefined : (
          <>
            {actual ? <button type="button" disabled={busy} onClick={() => void remove()} className={cn("min-h-11 rounded-full px-5 text-sm font-semibold text-peligro underline-offset-4 hover:underline disabled:opacity-50", focusRing)}>Quitar</button> : null}
            <button type="button" disabled={busy} onClick={() => input.current?.click()} className={cn("min-h-11 rounded-full bg-hueso px-5 text-sm font-bold text-noche hover:bg-hueso/90 disabled:opacity-50", focusRing)}>
              {actual ? "Cambiar" : "Subir"}
            </button>
          </>
        )}>
        {file ? (
          <ImageCropper file={file} aspect={config.aspect} outputWidth={config.outputWidth} round={kind === "avatar"} onCancel={() => setFile(null)} onDone={upload} />
        ) : (
          <div className={cn("mx-auto overflow-hidden bg-linea", kind === "avatar" ? "aspect-square w-full max-w-sm rounded-full" : "aspect-[3/1] w-full rounded-md")}>
            {grande ? <img src={grande} alt={`${config.title} actual`} className="size-full object-cover" /> : (
              <p className="grid size-full place-items-center p-4 text-center text-sm text-arena">Aún no tienes {kind === "avatar" ? "foto de perfil" : "portada"}.</p>
            )}
          </div>
        )}
        {kind === "cover" && !actual && shown && !removed && !file ? <p className="mt-3 text-sm text-arena">Es la foto de tu anuncio más reciente. Sube una para usar la tuya.</p> : null}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true"
          onChange={(event) => { const next = event.target.files?.[0]; if (next) setFile(next); event.target.value = ""; }} />
        {busy ? <p className="mt-3 text-sm" role="status">Guardando…</p> : null}
        {status ? <p className={cn("mt-3 text-sm", status.tone === "error" ? "text-peligro" : "text-hueso")} role={status.tone === "error" ? "alert" : "status"}>{status.text}</p> : null}
      </Lightbox>
    </>
  );
}
