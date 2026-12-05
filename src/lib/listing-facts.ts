import type { PublicListingSummary } from "@/lib/public-marketplace";

/** Motor y transmisión tal como los escribió el vendedor; lo que falte se omite. */
export function powertrainFacts(listing: Pick<PublicListingSummary, "engine" | "transmission">) {
  return [listing.engine, listing.transmission].map((value) => value?.trim()).filter((value): value is string => Boolean(value));
}
