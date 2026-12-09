"use client";
/* eslint-disable @next/next/no-img-element -- variantes ya dimensionadas por el pipeline de BR-25 */

import { AtSign, MapPin, Pencil } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { requestEmailChange } from "@/app/cuenta/email-actions";
import { removeImage, updateFields, uploadImage } from "@/app/public-profile/actions";
import { focusRing } from "@/components/ui/styles";
import type { PublicProfile } from "@/lib/public-profile";
import { cn } from "@/lib/utils";
import { ProfileAvatar } from "./profile-avatar";
import { ImagenEditable } from "./imagen-editable";
import { ProfileEditor, type ProfileEditorInitial } from "./profile-editor";

const adapter = { uploadImage, removeImage, updateFields };

/**
 * Mi cuenta (BR-25): la misma vista del perfil público (portada, avatar, nombre, @username, bio) con modo edición
 * para el dueño. Los datos privados (correo y rol) van aparte, debajo.
 */
export function PerfilCuenta({ profile, cover, editInitial, startEditing = false }: {
  profile: PublicProfile;
  /** Portada a mostrar: la propia o la de su anuncio más reciente. */
  cover: string | null;
  editInitial: ProfileEditorInitial;
  startEditing?: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(startEditing);
  const refresh = () => router.refresh();

  return (
    <section aria-labelledby="perfil-nombre" className="-mx-5 md:mx-0">
      <ImagenEditable kind="cover" adapter={adapter} own={editInitial.cover} shown={cover} onSaved={refresh}
        className="w-full overflow-hidden md:rounded-[1.25rem]">
        <span className="relative block aspect-[3/1] min-h-32 overflow-hidden bg-[linear-gradient(160deg,var(--color-nivel-inventario),var(--color-noche))]">
          {cover ? <img src={cover} alt="" className={cn("size-full object-cover", !profile.cover && "opacity-70")} /> : null}
          <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-noche via-noche/30 to-transparent" />
        </span>
      </ImagenEditable>
      <div className="px-5 md:px-6">
        <header className="relative -mt-12 flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-6">
          <ImagenEditable kind="avatar" adapter={adapter} own={editInitial.avatar} shown={editInitial.avatar} onSaved={refresh} className="self-start rounded-full">
            <ProfileAvatar profile={profile} size={112} />
          </ImagenEditable>
          <div className="min-w-0 flex-1 sm:pb-1">
            <h1 id="perfil-nombre" className="titulo text-[clamp(1.75rem,6vw,2.5rem)] leading-[1.05] tracking-[-0.04em] [overflow-wrap:anywhere]">
              {profile.displayName ?? `@${profile.username}`}
            </h1>
            {profile.displayName ? <p className="mt-1 text-guia text-arena">@{profile.username}</p> : null}
          </div>
          {!editing ? (
            <button type="button" onClick={() => setEditing(true)}
              className={cn("inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-hueso/30 px-5 text-sm font-bold hover:border-hueso sm:self-end", focusRing)}>
              <Pencil className="size-4" aria-hidden="true" />Editar perfil
            </button>
          ) : null}
        </header>

        {editing ? (
          <div className="mt-8">
            <div className="mb-6 flex items-center justify-between gap-4">
              <h2 className="text-guia text-hueso">Editar perfil</h2>
              <button type="button" onClick={() => { setEditing(false); router.refresh(); }} className={cn("min-h-11 rounded-full bg-hueso px-5 text-sm font-bold text-noche", focusRing)}>Listo</button>
            </div>
            <ProfileEditor username={profile.username} adapter={adapter} initial={editInitial} showPublicLink={false} showImages={false} onSaved={refresh} />
          </div>
        ) : (
          <div className="mt-5 max-w-2xl space-y-3">
            {profile.bio ? <p className="text-cuerpo whitespace-pre-line text-hueso">{profile.bio}</p> : <p className="text-nota text-tabaco">Aún no tienes bio. Cuéntales a los compradores quién eres.</p>}
            <ul className="etiqueta flex flex-wrap gap-x-5 gap-y-1.5 text-meta text-tabaco">
              {profile.city ? <li className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" aria-hidden="true" />{profile.city.label}</li> : null}
              {profile.instagram ? <li className="inline-flex items-center gap-1.5"><AtSign className="size-3.5" aria-hidden="true" />{profile.instagram}</li> : null}
            </ul>
            <Link href={`/u/${profile.username}`} className={cn("inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4", focusRing)}>Ver mi perfil público</Link>
          </div>
        )}
      </div>
    </section>
  );
}

const EMAIL_ERROR = {
  AUTH_REQUIRED: "Tu sesión terminó. Vuelve a entrar.",
  INVALID: "Escribe un correo válido y distinto al actual.",
  RATE_LIMITED: "Pediste muchos cambios seguidos. Intenta en unos minutos.",
} as Record<string, string>;

/** Datos privados: solo los ve el dueño. El cambio de correo se confirma desde ambos buzones (Supabase Auth). */
export function DatosPrivados({ email, role }: { email: string | null; role: string }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  return (
    <section aria-labelledby="privados-titulo" className="mt-10 border-t pt-8">
      <h2 id="privados-titulo" className="text-2xl titulo">Datos privados</h2>
      <p className="mt-1 text-sm text-arena">Solo tú los ves.</p>
      <dl className="mt-5 grid max-w-xl gap-4 text-sm">
        <div>
          <dt className="font-bold">Correo</dt>
          <dd className="mt-1 flex flex-wrap items-center gap-x-4">
            <span className="[overflow-wrap:anywhere]">{email ?? "No disponible"}</span>
            {!open ? <button type="button" onClick={() => setOpen(true)} className={cn("min-h-11 font-semibold underline underline-offset-4", focusRing)}>Cambiar correo</button> : null}
          </dd>
          {open ? (
            <form className="mt-3 grid gap-3" noValidate onSubmit={async (event) => {
              event.preventDefault();
              setBusy(true); setStatus(null);
              const result = await requestEmailChange(value);
              setBusy(false);
              setStatus(result.ok
                ? { tone: "ok", text: "Te enviamos un enlace a ambos correos. El cambio se aplica cuando lo confirmes." }
                : { tone: "error", text: EMAIL_ERROR[result.error] ?? "No pudimos pedir el cambio. Intenta de nuevo." });
            }}>
              <label className="font-semibold" htmlFor="nuevo-correo">Correo nuevo</label>
              <input id="nuevo-correo" type="email" autoComplete="email" value={value} onChange={(event) => setValue(event.target.value)} className="w-full border bg-campo px-3 py-2.5" />
              <div className="flex flex-wrap items-center gap-4">
                <button disabled={busy || !value.trim()} className={cn("min-h-11 rounded-full bg-hueso px-5 font-bold text-noche disabled:opacity-50", focusRing)}>{busy ? "Enviando…" : "Enviar confirmación"}</button>
                <button type="button" onClick={() => { setOpen(false); setStatus(null); setValue(""); }} className={cn("min-h-11 font-semibold", focusRing)}>Cancelar</button>
              </div>
              {status ? <p role={status.tone === "error" ? "alert" : "status"} className={status.tone === "error" ? "text-peligro" : "text-hueso"}>{status.text}</p> : null}
            </form>
          ) : null}
        </div>
        <div><dt className="font-bold">Rol</dt><dd className="mt-1">{role === "user" ? "Usuario" : role === "staff" ? "Staff" : "Admin"}</dd></div>
      </dl>
    </section>
  );
}
