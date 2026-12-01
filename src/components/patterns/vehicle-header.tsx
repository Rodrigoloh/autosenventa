import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { PhotoFrame } from "./photo-frame";
import { UnbrokenName } from "./unbroken-name";

/** Encabezado móvil del detalle. Lo que no se conozca se omite. */
export function VehicleHeader({ photo, photoOrientation = "landscape", photoCount, galleryAction, eyebrow, brand, model, accent, price, facts = [], headingLevel = 1 }: {
  photo?: ReactNode;
  /** Según el ancho y alto de la portada. Sin fotos se usa 4:3. */
  photoOrientation?: "landscape" | "portrait";
  photoCount: number;
  galleryAction?: ReactNode;
  eyebrow?: string;
  brand?: string;
  model: string;
  /** Frase corta: año y color. */
  accent?: string;
  price: string;
  facts?: string[];
  headingLevel?: 1 | 2 | 3;
}) {
  const Heading = `h${headingLevel}` as const;
  return (
    <header>
      <div className="relative mx-3">
        <PhotoFrame className={photoOrientation === "portrait" ? "h-[min(440px,68svh)] min-h-80" : "aspect-[4/3]"}>{photo}</PhotoFrame>
        {photoCount > 0 ? (
          <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-3">
            <p className="etiqueta rounded-full bg-noche/90 px-3 py-2 text-dato">
              <span className="sr-only">Foto </span>1 / {photoCount}
            </p>
            {galleryAction}
          </div>
        ) : null}
      </div>
      <div className="px-5 pt-7">
        {eyebrow ? <p className="etiqueta mb-3.5 text-meta text-tabaco">{eyebrow}</p> : null}
        <Heading>
          {brand ? <><span className="block text-guia tracking-[-0.02em] text-arena">{brand}</span>{" "}</> : null}
          {/* Los nombres largos bajan de tamaño para no partirse. */}
          <span className={cn("titulo block wrap-break-word", model.length > 10 ? "text-titulo-l" : "text-modelo")}>
            <UnbrokenName>{model}</UnbrokenName>
          </span>
        </Heading>
        {accent ? <p className="acento-serif mt-2 text-titulo-xs text-acento">{accent}</p> : null}
        <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-linea pt-4">
          <p className="precio text-precio">{price}</p>
          <p className="etiqueta text-meta text-tabaco">MXN · Precio publicado</p>
        </div>
        {facts.length ? (
          <ul className="etiqueta mt-3.5 flex flex-wrap gap-x-4 gap-y-1.5 text-dato text-arena">
            {facts.map((fact) => <li key={fact}>{fact}</li>)}
          </ul>
        ) : null}
      </div>
    </header>
  );
}

/**
 * Barra fija del detalle móvil. Debe ser el último elemento del contenedor que acompaña:
 * con `sticky` conserva su espacio y no tapa el contenido final.
 */
export function StickyPriceBar({ price, action }: { price: string; action: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-linea bg-noche/96 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <p className="precio text-nombre"><span className="sr-only">Precio: </span>{price}</p>
      {action}
    </div>
  );
}
