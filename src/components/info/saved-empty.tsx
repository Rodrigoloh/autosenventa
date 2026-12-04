import Link from "next/link";
import { Bookmark } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";

/** Guardados vacío (§5). Se usa cuando Guardados funcione (BR-16, entrega A4); hoy solo vive en /dev/ui#contenido. */
export function SavedEmpty() {
  return (
    <div className="max-w-sm text-center">
      <Bookmark className="mx-auto size-8 stroke-[1.4] text-tabaco" aria-hidden="true" />
      <h2 className="titulo mt-4 text-titulo-xs text-hueso">Aún no guardas ningún auto.</h2>
      <p className="mt-3 text-cuerpo text-arena">Toca el marcador en un anuncio para tenerlo a la mano.</p>
      <Link href="/autos" className={buttonVariants({ variant: "secondary", className: "mt-6" })}>Explorar autos</Link>
    </div>
  );
}
