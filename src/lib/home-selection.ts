import type { PublicListingSummary } from "@/lib/public-marketplace";

export const FEATURED_MIN = 4;
export const FEATURED_MAX = 6;

const newest = (a: PublicListingSummary, b: PublicListingSummary) =>
  new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime();

/**
 * Auto de la semana y Destacados de la home móvil.
 * Auto de la semana: el destacado más reciente (la selección editorial será BR-19); sin destacados, el más reciente.
 * Destacados: de 4 a 6, sin repetir el auto de la semana. Si faltan, se completan con los publicados más recientes.
 * Con menos de 4 anuncios disponibles en total, se muestran los que haya.
 */
export function pickHomeSelection(listings: PublicListingSummary[]) {
  const recent = [...listings].sort(newest);
  const featured = listings.filter((listing) => listing.isFeatured)
    .sort((a, b) => (a.featuredOrder ?? Number.MAX_SAFE_INTEGER) - (b.featuredOrder ?? Number.MAX_SAFE_INTEGER));
  const weekCar = [...featured].sort(newest)[0] ?? recent[0] ?? null;
  const rest = (list: PublicListingSummary[]) => list.filter((listing) => listing.id !== weekCar?.id);
  const picked = rest(featured).slice(0, FEATURED_MAX);
  const seen = new Set(picked.map((listing) => listing.id));
  for (const listing of rest(recent)) {
    if (picked.length >= FEATURED_MIN) break;
    if (!seen.has(listing.id)) { picked.push(listing); seen.add(listing.id); }
  }
  return { weekCar, featured: picked };
}
