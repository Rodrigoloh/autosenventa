import type { Metadata } from "next";
import Link from "next/link";
import { Bookmark } from "lucide-react";
import { focusRing } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Guardados" };

/** Destino de la barra inferior. La lista real llega con BR-16 (entrega A4). */
export default function GuardadosPage() {
  return (
    <main className="public-shell grid min-w-0 flex-1 place-items-center px-5 py-20 text-center">
      <div className="max-w-sm">
        <Bookmark className="mx-auto size-8 stroke-[1.4] text-tabaco" aria-hidden="true" />
        <h1 className="titulo mt-4 text-titulo-xs text-hueso">Guardados</h1>
        <p className="mt-3 text-cuerpo text-arena">Muy pronto podrás guardar autos para volver a verlos aquí.</p>
        <Link href="/autos" className={`mt-6 inline-flex min-h-11 items-center rounded-full border border-linea-fuerte px-5 text-nota text-hueso hover:border-hueso ${focusRing}`}>Explorar autos</Link>
      </div>
    </main>
  );
}
