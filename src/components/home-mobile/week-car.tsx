import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import { formatMxn } from "@/lib/listing-display";
import type { PublicListingSummary } from "@/lib/public-marketplace";
import { cn } from "@/lib/utils";

/**
 * Nivel 1 (naranja). Foto a sangre que pasa por debajo del encabezado y se funde con el fondo.
 * La cita del dueño espera a BR-14; mientras tanto, la línea final lleva al anuncio.
 */
export function WeekCar({ listing }: { listing: PublicListingSummary }) {
  const cover = listing.photos[0];
  const name = listing.modelName ?? listing.title;
  const facts = [listing.year, listing.city].filter(Boolean).join(" · ");
  return (
    <section aria-label="Auto de la semana" data-nivel="semana" className="-mt-16 bg-[var(--section-bg)]">
      <Link href={`/autos/${listing.id}`} data-listing-id={listing.id} className={cn("group block", focusRing, "focus-visible:-outline-offset-4")}>
        <div className="relative h-[clamp(24rem,62svh,34rem)] bg-grafito">
          {cover?.url
            ? <Image src={cover.url} alt={[listing.year, listing.brandName, name].filter(Boolean).join(" ")} fill priority unoptimized sizes="100vw" className="object-cover" />
            : <span className="etiqueta absolute inset-0 grid place-items-center text-meta text-arena">Fotografía pendiente</span>}
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-32 bg-linear-to-b from-noche/55 to-transparent" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-30 bg-linear-to-t from-[var(--section-bg)] to-transparent" />
          <span className="etiqueta absolute bottom-5 left-5 inline-flex h-6.5 items-center rounded-full bg-[var(--section-accent)] px-2.5 text-[0.625rem] text-[var(--section-on-accent)]">Auto de la semana</span>
        </div>
        <div className="px-5 pt-4 pb-14">
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">
              {listing.brandName ? <p className="text-[0.9375rem] text-tabaco">{listing.brandName}</p> : null}
              <h2 className="titulo text-[clamp(2.75rem,16vw,4rem)] leading-[0.9] tracking-[-0.06em] [overflow-wrap:anywhere]">{name}</h2>
            </div>
            <div className="pb-1.5 text-right">
              <p className="precio text-[1.375rem]">{formatMxn(listing.priceMxn)}</p>
              {facts ? <p className="etiqueta text-meta text-tabaco">{facts}</p> : null}
            </div>
          </div>
          <div aria-hidden="true" className="mt-4.5 mb-3.5 h-px bg-linea" />
          <p className="flex items-center justify-between text-cuerpo text-arena group-hover:text-hueso">
            Ver el anuncio
            <ArrowRight className="size-4.5 stroke-[1.6] text-[var(--section-accent)]" aria-hidden="true" />
          </p>
        </div>
      </Link>
    </section>
  );
}
