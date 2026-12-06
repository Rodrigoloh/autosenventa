import Image from "next/image";
import Link from "next/link";
import { focusRing } from "@/components/ui/styles";
import { relativeListingDate } from "@/lib/listing-dates";
import { formatMxn } from "@/lib/listing-display";
import { powertrainFacts } from "@/lib/listing-facts";
import type { PublicListingSummary } from "@/lib/public-marketplace";
import { CompleteBadge } from "@/components/publish/score";
import { COMPLETE_BADGE_SCORE } from "@/lib/listing-completeness";
import { cn } from "@/lib/utils";

/**
 * Tarjeta del catálogo (Cromo V5): foto 4:3, nombre con el año en serif, precio, motor · transmisión,
 * y abajo ciudad (o distancia, si se filtró por ubicación) y la antigüedad del anuncio.
 */
export function PublicListingCard({ listing }: { listing: PublicListingSummary & { distanceKm?: number | null } }) {
  const cover = listing.photos.find((photo) => photo.url);
  const name = [listing.brandName, listing.modelName].filter(Boolean).join(" ") || listing.title;
  const facts = powertrainFacts(listing);
  const date = relativeListingDate(listing.publishedAt);
  const place = typeof listing.distanceKm === "number"
    ? `A ${new Intl.NumberFormat("es-MX").format(listing.distanceKm)} km${listing.city ? ` · ${listing.city}` : ""}`
    : listing.city;
  return (
    <article className="group min-w-0" data-listing-id={listing.id}>
      <Link href={`/autos/${listing.id}`} className={cn("block rounded-[0.875rem]", focusRing)}>
        <div className="relative aspect-[4/3] overflow-hidden rounded-[0.625rem] bg-grafito lg:rounded-[0.875rem]">
          {cover?.url
            ? <Image src={cover.url} alt={name} fill unoptimized sizes="(min-width: 1024px) 22vw, 50vw" className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02] motion-reduce:transition-none" />
            : <span className="etiqueta absolute inset-0 grid place-items-center text-[0.625rem] text-tabaco">Fotografía pendiente</span>}
          {listing.completenessScore !== undefined && listing.completenessScore >= COMPLETE_BADGE_SCORE ? <CompleteBadge className="absolute top-2.5 left-2.5 max-lg:px-1.5 max-lg:text-[0.625rem]" /> : null}
        </div>
        <div className="pt-2 lg:pt-3">
          <h3 className="line-clamp-2 text-[0.875rem] leading-tight tracking-[-0.01em] text-balance text-hueso lg:text-[1.0625rem]">
            {name}{listing.year ? <span className="acento-serif ml-1.5 text-arena">{listing.year}</span> : null}
          </h3>
          <p className="mt-0.5 text-[0.8125rem] text-arena tabular-nums lg:mt-1 lg:text-cuerpo lg:text-hueso">{formatMxn(listing.priceMxn)}</p>
          {facts.length ? <p className="etiqueta mt-1.5 truncate text-[0.625rem] text-arena">{facts.join(" · ")}</p> : null}
          {place || date ? (
            <p className="etiqueta mt-1 flex min-w-0 gap-x-2 text-[0.625rem] text-tabaco">
              {place ? <span className="truncate">{place}</span> : null}
              {date ? <span className="ml-auto shrink-0">{date}</span> : null}
            </p>
          ) : null}
        </div>
      </Link>
    </article>
  );
}
