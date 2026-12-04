import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import type { PublicListingSummary } from "@/lib/public-marketplace";
import { cn } from "@/lib/utils";
import { ListingTile } from "./listing-tile";

/** Nivel 04 de escritorio: los 4 anuncios más recientes y el único «Ver todo el inventario» de la home. */
export function RecentRow({ listings }: { listings: PublicListingSummary[] }) {
  return (
    <section aria-labelledby="recientes-escritorio" className="bg-[linear-gradient(180deg,var(--color-nivel-inventario)_0px,var(--color-noche)_10rem)] pt-16 pb-20">
      <div className="mx-auto max-w-7xl px-8">
        <p className="antetitulo pb-2.5 text-acento">04 · Recién publicados</p>
        <h2 id="recientes-escritorio" className="titulo mb-7 text-titulo-s">Recién publicados</h2>
        <ul className="grid grid-cols-4 gap-5">
          {listings.map((listing) => <li key={listing.id} data-listing-id={listing.id}><ListingTile listing={listing} /></li>)}
        </ul>
        <div className="mt-10 flex justify-center">
          <Link href="/autos" className={cn("inline-flex min-h-12 items-center gap-2 rounded-full border border-hueso/16 px-7 text-cuerpo text-hueso hover:border-hueso/40", focusRing)}>
            Ver todo el inventario <ArrowRight className="size-4 stroke-[1.6] text-acento" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
