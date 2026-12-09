"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

/** Error recuperable del asistente: el borrador no se perdió; se puede reintentar o volver a Mis anuncios. */
export function EditorNoDisponible({ onRetry }: { onRetry?: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <section role="alert" className="mx-auto max-w-2xl px-5 py-12">
      <p className="antetitulo text-acento">Publicar mi auto</p>
      <h1 className="mt-3 text-4xl titulo">No pudimos abrir tu anuncio</h1>
      <p className="mt-4 leading-7 text-arena">Tu borrador está guardado. Fue un problema de nuestro lado; inténtalo de nuevo en un momento.</p>
      <div className="mt-8 flex flex-wrap items-center gap-5">
        <button type="button" disabled={pending} onClick={() => start(() => { onRetry?.(); router.refresh(); })}
          className="inline-flex min-h-12 items-center rounded-full bg-hueso px-6 text-base font-bold text-noche hover:bg-hueso/90 disabled:opacity-60">
          {pending ? "Reintentando…" : "Reintentar"}
        </button>
        <Link href="/cuenta/anuncios" className="min-h-11 content-center font-semibold underline underline-offset-4">Ir a Mis anuncios</Link>
      </div>
    </section>
  );
}
