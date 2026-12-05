import { PublicListingCard } from "@/components/public-listing-card";
import type { PublicListingSummary } from "@/lib/public-marketplace";

export function PublicListingGrid({ listings }: { listings: PublicListingSummary[] }) {
  return <div data-public-listing-grid className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-7 lg:grid-cols-3 lg:gap-x-5 lg:gap-y-10 xl:grid-cols-4">{listings.map((listing) => <PublicListingCard key={listing.id} listing={listing} />)}</div>;
}
