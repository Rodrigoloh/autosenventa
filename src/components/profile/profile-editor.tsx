"use client";
/* eslint-disable @next/next/no-img-element -- vistas previas locales */

import { useRef, useState } from "react";
import { ImageCropper } from "./image-cropper";
import { BIO_MAX, checkProfileImage, mockProfileOwner, normalizeInstagram, validateProfileFields, type ProfileImageKind, type ProfileOwnerAdapter } from "@/lib/public-profile";

const ERROR_TEXT = {
  AUTH_REQUIRED: "Tu sesión terminó. Vuelve a entrar.",
  INVALID: "Revisa los campos marcados.",
  TOO_LARGE: "La imagen recortada pesa más de 4 MB. Prueba con una foto más ligera.",
  RATE_LIMITED: "Hiciste muchos cambios seguidos. Intenta en un minuto.",
  UNKNOWN: "No pudimos guardar. Intenta de nuevo.",
} as const;

const IMAGE = {
  avatar: { title: "Foto de perfil", aspect: 1, outputWidth: 400, hint: "Cuadrada. Se muestra en círculo." },
  cover: { title: "Portada", aspect: 3, outputWidth: 2400, hint: "Horizontal, 3:1. Si no subes una, usamos la foto de tu anuncio más reciente." },
} as const;

/**
 * Edición del perfil público: avatar y portada (recorte en el navegador antes de subir), bio, ciudad e Instagram.
 * Usa el adaptador simulado hasta BR-25: valida igual que el contrato, pero todavía no guarda.
 */
export function ProfileEditor({ username, adapter = mockProfileOwner }: { username: string; adapter?: ProfileOwnerAdapter }) {
  return (
    <div className="grid max-w-2xl gap-10">
      <p role="note" className="border border-hueso/12 bg-transparent p-4 text-sm text-arena">
        Vista previa: esta pantalla todavía no guarda cambios. Se conecta cuando esté lista la parte del servidor (BR-25).
      </p>
      <ImageField kind="avatar" adapter={adapter} />
      <ImageField kind="cover" adapter={adapter} />
      <FieldsForm adapter={adapter} />
      <a href={`/u/${username}`} className="text-sm font-semibold underline underline-offset-4">Ver mi perfil público</a>
    </div>
  );
}

function ImageField({ kind, adapter }: { kind: ProfileImageKind; adapter: ProfileOwnerAdapter }) {
  const config = IMAGE[kind];
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (blob: Blob, url: string) => {
    setFile(null); setStatus(null);
    const tooLarge = checkProfileImage(blob);
    if (tooLarge) { URL.revokeObjectURL(url); setStatus({ tone: "error", text: ERROR_TEXT[tooLarge] }); return; }
    setBusy(true);
    const result = await adapter.uploadImage(kind, blob);
    setBusy(false);
    if (result.ok) { setPreview(url); setStatus({ tone: "ok", text: "Listo." }); } else setStatus({ tone: "error", text: ERROR_TEXT[result.error] });
  };
  const remove = async () => {
    setBusy(true); setStatus(null);
    const result = await adapter.removeImage(kind);
    setBusy(false);
    if (result.ok) { setPreview(null); setStatus({ tone: "ok", text: "Quitada." }); } else setStatus({ tone: "error", text: ERROR_TEXT[result.error] });
  };

  return (
    <section aria-labelledby={`${kind}-titulo`} className="border-t pt-6">
      <h2 id={`${kind}-titulo`} className="text-xl font-bold">{config.title}</h2>
      <p className="mt-1 text-sm text-arena">{config.hint}</p>
      <div className="mt-4">
        {file ? (
          <ImageCropper file={file} aspect={config.aspect} outputWidth={config.outputWidth} round={kind === "avatar"} onCancel={() => setFile(null)} onDone={upload} />
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            <div className={`overflow-hidden bg-linea ${kind === "avatar" ? "size-24 rounded-full" : "aspect-[3/1] w-full max-w-md rounded-md"}`}>
              {preview ? <img src={preview} alt={`${config.title} actual`} className="size-full object-cover" /> : null}
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" disabled={busy} onClick={() => input.current?.click()} className="min-h-11 bg-hueso px-5 text-sm font-bold text-noche hover:bg-hueso/90 disabled:opacity-50 rounded-full">
                {preview ? "Reemplazar" : "Subir"}
              </button>
              {preview ? <button type="button" disabled={busy} onClick={remove} className="min-h-11 px-5 text-sm font-semibold disabled:opacity-50 underline-offset-4 hover:underline">Quitar</button> : null}
            </div>
          </div>
        )}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true"
          onChange={(event) => { const next = event.target.files?.[0]; if (next) setFile(next); event.target.value = ""; }} />
        {busy ? <p className="mt-3 text-sm" role="status">Guardando…</p> : null}
        {status ? <p className={`mt-3 text-sm ${status.tone === "error" ? "text-peligro" : "text-hueso"}`} role={status.tone === "error" ? "alert" : "status"}>{status.text}</p> : null}
      </div>
    </section>
  );
}

function FieldsForm({ adapter }: { adapter: ProfileOwnerAdapter }) {
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("");
  const [instagram, setInstagram] = useState("");
  const [errors, setErrors] = useState<ReturnType<typeof validateProfileFields>>({});
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const field = "mt-2 w-full border bg-campo px-3 py-2.5 font-normal";

  return (
    <form className="grid gap-5 border-t pt-6" noValidate onSubmit={async (event) => {
      event.preventDefault();
      const fields = { bio, cityId: city.trim() || null, instagram };
      const found = validateProfileFields(fields);
      setErrors(found); setStatus(null);
      if (Object.keys(found).length) return;
      setBusy(true);
      const result = await adapter.updateFields(fields);
      setBusy(false);
      setStatus(result.ok ? { tone: "ok", text: "Perfil actualizado." } : { tone: "error", text: ERROR_TEXT[result.error] });
    }}>
      <h2 className="text-xl font-bold">Sobre ti</h2>
      <label className="block text-sm font-semibold">
        Bio
        <textarea value={bio} onChange={(event) => setBio(event.target.value)} rows={4} aria-invalid={Boolean(errors.bio)} aria-describedby="bio-ayuda" className={field} />
        <span id="bio-ayuda" className={`mt-1 block text-xs font-normal ${bio.length > BIO_MAX ? "text-peligro" : "text-arena"}`}>
          {errors.bio ?? `${bio.length} / ${BIO_MAX}`}
        </span>
      </label>
      <label className="block text-sm font-semibold">
        Ciudad
        <input value={city} onChange={(event) => setCity(event.target.value)} placeholder="Municipio" aria-describedby="ciudad-ayuda" className={field} />
        <span id="ciudad-ayuda" className="mt-1 block text-xs font-normal text-arena">La lista de municipios llega con BR-23.</span>
      </label>
      <label className="block text-sm font-semibold">
        Instagram (opcional)
        <input value={instagram} onChange={(event) => setInstagram(event.target.value)} placeholder="@usuario" autoComplete="off" aria-invalid={Boolean(errors.instagram)} aria-describedby="ig-ayuda" className={field} />
        <span id="ig-ayuda" className={`mt-1 block text-xs font-normal ${errors.instagram ? "text-peligro" : "text-arena"}`}>
          {errors.instagram ?? (normalizeInstagram(instagram) ? `Se mostrará como @${normalizeInstagram(instagram)}` : "Solo tu usuario; también puedes pegar el enlace de tu perfil.")}
        </span>
      </label>
      <div className="flex items-center gap-4">
        <button disabled={busy} className="min-h-11 bg-hueso px-5 text-sm font-bold text-noche hover:bg-hueso/90 disabled:opacity-50 rounded-full">{busy ? "Guardando…" : "Guardar"}</button>
        {status ? <p className={`text-sm ${status.tone === "error" ? "text-peligro" : "text-hueso"}`} role={status.tone === "error" ? "alert" : "status"}>{status.text}</p> : null}
      </div>
    </form>
  );
}
