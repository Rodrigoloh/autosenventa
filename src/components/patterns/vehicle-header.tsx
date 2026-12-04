import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { PhotoFrame } from "./photo-frame";
import { UnbrokenName } from "./unbroken-name";

type Orientation = "landscape" | "portrait";

/** Portada limpia: sin título ni degradado. Solo el contador y la acción de galería, con fondo propio. */
export function VehicleCover({ photo, photoOrientation = "landscape", photoCount, galleryAction, className, frameClassName, showCounter = true }: {
  photo?: ReactNode;
  /** Según el ancho y alto de la portada. Sin fotos se usa 4:3. */
  photoOrientation?: Orientation;
  photoCount: number;
  galleryAction?: ReactNode;
  className?: string;
  /** Ajustes del marco por página, por ejemplo en escritorio. */
  frameClassName?: string;
  /** false cuando la foto trae su propio contador (carrusel). */
  showCounter?: boolean;
}) {
  return (
    <div className={cn("relative", className)}>
      <PhotoFrame
        className={cn(photoOrientation === "portrait" ? "h-[min(440px,68svh)] min-h-80" : "aspect-[4/3]", frameClassName)}
      >
        {photo}
      </PhotoFrame>
      {photoCount > 0 ? (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-3 [&>*]:pointer-events-auto">
          {showCounter ? (
            <p className="etiqueta rounded-full bg-noche/90 px-3 py-2 text-dato">
              <span className="sr-only">Foto </span>1 / {photoCount}
            </p>
          ) : null}
          <div className="ml-auto">{galleryAction}</div>
        </div>
      ) : null}
    </div>
  );
}

/** Marca, modelo, año y color, precio y datos. Lo que no se conozca se omite. */
export function VehicleTitle({ eyebrow, brand, model, variant, accent, price, facts = [], headingLevel = 1 }: {
  eyebrow?: string;
  brand?: string;
  model: string;
  variant?: string;
  /** Frase corta: año y color. */
  accent?: string;
  price: string;
  facts?: string[];
  headingLevel?: 1 | 2 | 3;
}) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div>
      {eyebrow ? <p className="etiqueta mb-3.5 text-meta text-tabaco">{eyebrow}</p> : null}
      <Heading>
        {brand ? <><span className="block text-guia tracking-[-0.02em] text-arena">{brand}</span>{" "}</> : null}
        {/* Los nombres largos bajan de tamaño para no partirse. */}
        <span className={cn("titulo block wrap-break-word", model.length > 10 ? "text-titulo-l" : "text-modelo")}>
          <UnbrokenName>{model}</UnbrokenName>
        </span>
        {variant ? <>{" "}<span className="mt-2 block text-guia tracking-[-0.02em] text-arena">{variant}</span></> : null}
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
  );
}

/** Encabezado móvil del detalle: portada y título juntos. */
export function VehicleHeader({ photo, photoOrientation, photoCount, galleryAction, ...title }: {
  photo?: ReactNode;
  photoOrientation?: Orientation;
  photoCount: number;
  galleryAction?: ReactNode;
} & Parameters<typeof VehicleTitle>[0]) {
  return (
    <header>
      <VehicleCover className="mx-3" photo={photo} photoOrientation={photoOrientation} photoCount={photoCount} galleryAction={galleryAction} />
      <div className="px-5 pt-7"><VehicleTitle {...title} /></div>
    </header>
  );
}

/**
 * Barra fija del detalle móvil. Debe ser el último elemento del contenedor que acompaña:
 * con `sticky` conserva su espacio y no tapa el contenido final.
 */
export function StickyPriceBar({ price, action, className }: { price: string; action: ReactNode; className?: string }) {
  return (
    <div className={cn("sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-linea bg-noche px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]", className)}>
      <p className="precio text-nombre"><span className="sr-only">Precio: </span>{price}</p>
      {action}
    </div>
  );
}
