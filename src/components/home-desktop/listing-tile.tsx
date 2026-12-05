import Image from "next/image";
import Link from "next/link";
import { focusRing } from "@/components/ui/styles";
import { relativeListingDate } from "@/lib/listing-dates";
import { formatMxn } from "@/lib/listing-display";
import { powertrainFacts } from "@/lib/listing-facts";
import type { PublicListingSummary } from "@/lib/public-marketplace";
import { cn } from "@/lib/utils";

/** Tarjeta de escritorio V5: foto 4:3, nombre en hasta dos renglones, año y precio, motor · transmisión, ciudad y antigüedad en DM Mono. */
export function ListingTile({ listing }: { listing: PublicListingSummary }) {
  const cover = listing.photos.find((photo) => photo.url);
  const facts = powertrainFacts(listing);
  const date = relativeListingDate(listing.publishedAt);
  const name = [listing.brandName, listing.modelName].filter(Boolean).join(" ") || listing.title;
  return (
    <Link href={`/autos/${listing.id}`}
      className={cn("group block overflow-hidden rounded-[1.25rem] border border-hueso/7 bg-tarjeta transition-colors hover:border-hueso/16", focusRing)}>
      <div className="relative aspect-[4/3] bg-grafito">
        {cover?.url ? <Image src={cover.url} alt="" fill unoptimized sizes="30vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.02]" /> : null}
      </div>
      <div className="px-5 pt-4 pb-5">
        <h3 className="line-clamp-2 text-xl leading-[1.15] tracking-[-0.02em] text-balance">{name}</h3>
        <div className="mt-1.5 flex items-baseline justify-between gap-3">
          {listing.year ? <p className="acento-serif text-[1.0625rem] text-tabaco">{listing.year}</p> : <span />}
          <p className="precio shrink-0 text-[1.0625rem] font-normal">{formatMxn(listing.priceMxn)}</p>
        </div>
        {facts.length ? <p className="etiqueta mt-3 truncate text-[0.625rem] text-arena">{facts.join(" · ")}</p> : null}
        {listing.city || date ? (
          <p className="etiqueta mt-1.5 flex gap-2 text-[0.625rem] text-tabaco">
            {listing.city ? <span className="truncate">{listing.city}</span> : null}
            {date ? <span className="ml-auto shrink-0">{date}</span> : null}
          </p>
        ) : null}
      </div>
    </Link>
  );
}
