import type { PublicListingSummary } from "@/lib/public-marketplace";

export const PREMIUM_COUNT = 4;
export const FEATURED_MAX = 6;
export const MOBILE_FEATURED_MAX = 6;

/**
 * Selección de la home. Codex hará la selección real (BR-19); mientras tanto, `createMockHomePicks`
 * la arma con los anuncios publicados. Las firmas son las que usará el adaptador real.
 */
export type HomePicksAdapter = {
  /** Auto de la semana: 1 anuncio o ninguno. */
  getWeeklyPick(): Promise<PublicListingSummary | null>;
  /** 4 premium, sin repetir el auto de la semana. */
  getPremiumPicks(): Promise<PublicListingSummary[]>;
  /** Hasta 6 destacados, sin repetir ninguno de `exclude` (los 5 del hero). */
  getFeatured(exclude: string[]): Promise<PublicListingSummary[]>;
};

const newest = (a: PublicListingSummary, b: PublicListingSummary) =>
  new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime();
const byFeaturedOrder = (a: PublicListingSummary, b: PublicListingSummary) =>
  (a.featuredOrder ?? Number.MAX_SAFE_INTEGER) - (b.featuredOrder ?? Number.MAX_SAFE_INTEGER);

/**
 * Simulado: semana = el destacado más reciente (o el más reciente); premium = los destacados siguientes
 * por orden, completados con los más recientes; destacados = el resto, destacados primero y luego recientes.
 */
export function createMockHomePicks(listings: PublicListingSummary[]): HomePicksAdapter {
  const recent = [...listings].sort(newest);
  const featured = listings.filter((listing) => listing.isFeatured).sort(byFeaturedOrder);
  const weekly = [...featured].sort(newest)[0] ?? recent[0] ?? null;
  const ordered = [...featured, ...recent].filter((listing, index, all) =>
    listing.id !== weekly?.id && all.findIndex((other) => other.id === listing.id) === index);
  const premium = ordered.slice(0, PREMIUM_COUNT);
  return {
    async getWeeklyPick() { return weekly; },
    async getPremiumPicks() { return premium; },
    async getFeatured(exclude) {
      const skip = new Set(exclude);
      return ordered.filter((listing) => !skip.has(listing.id)).slice(0, FEATURED_MAX);
    },
  };
}

/** Lo que pinta la home: hero de escritorio (semana + 4 premium), destacados de escritorio y carrusel móvil. */
export async function loadHomePicks(adapter: HomePicksAdapter) {
  const [weekly, premium] = await Promise.all([adapter.getWeeklyPick(), adapter.getPremiumPicks()]);
  const hero = [weekly, ...premium].filter((listing): listing is PublicListingSummary => Boolean(listing));
  const featured = await adapter.getFeatured(hero.map((listing) => listing.id));
  // Móvil: el auto de la semana va arriba; el carrusel empieza con los 4 premium y sigue con destacados.
  const mobileFeatured = [...premium, ...featured].slice(0, MOBILE_FEATURED_MAX);
  return { weekly, premium, hero, featured, mobileFeatured };
}

/** Adaptador real (BR-19): la selección ya viene sin repetidos entre semana, premium y destacados. */
export function createEditorialHomePicks(selection: {
  weekly: { listing: PublicListingSummary } | null;
  premium: { listing: PublicListingSummary }[];
  featured: { listing: PublicListingSummary }[];
}): HomePicksAdapter {
  return {
    async getWeeklyPick() { return selection.weekly?.listing ?? null; },
    async getPremiumPicks() { return selection.premium.slice(0, PREMIUM_COUNT).map((pick) => pick.listing); },
    async getFeatured(exclude) {
      const skip = new Set(exclude);
      return selection.featured.map((pick) => pick.listing).filter((listing) => !skip.has(listing.id)).slice(0, FEATURED_MAX);
    },
  };
}

export type HeroFallback = { listing: PublicListingSummary; badge: "Destacado" | null };
const byScoreThenNewest = (a: PublicListingSummary, b: PublicListingSummary) =>
  (b.completenessScore ?? 0) - (a.completenessScore ?? 0) || newest(a, b);

/**
 * Hero cuando no hay Auto de la semana: la regla editorial (puntaje mínimo) se mantiene, pero la home no queda vacía
 * si hay anuncios publicados. Cadena: destacado de la selección → destacado con mayor puntaje → publicado más completo
 * (y, a igual puntaje, el más reciente). Solo los destacados llevan badge. Sin anuncios publicados: null.
 */
export function heroFallback(picks: { premium: PublicListingSummary[]; featured: PublicListingSummary[] }, listings: PublicListingSummary[]): HeroFallback | null {
  const editorial = [...picks.premium, ...picks.featured][0];
  if (editorial) return { listing: editorial, badge: "Destacado" };
  const featured = listings.filter((listing) => listing.isFeatured).sort(byScoreThenNewest)[0];
  if (featured) return { listing: featured, badge: "Destacado" };
  const best = [...listings].sort(byScoreThenNewest)[0];
  return best ? { listing: best, badge: null } : null;
}

export const FEATURED_MIN = 3;

/**
 * Destacados nunca desaparecen si hay publicados: primero los editoriales (≥ puntaje mínimo); si quedan menos de
 * FEATURED_MIN, se completan con los publicados de mayor puntaje (a igual puntaje, el más reciente), sin repetir
 * los del hero. `editorialIds` dice cuáles llevan badge; los de relleno no. Lista vacía: la sección se oculta.
 */
export function featuredWithFill(editorial: PublicListingSummary[], listings: PublicListingSummary[], heroIds: string[], max = FEATURED_MAX) {
  const skip = new Set(heroIds);
  const picked = editorial.filter((listing) => !skip.has(listing.id)).slice(0, max);
  picked.forEach((listing) => skip.add(listing.id));
  const fill = picked.length >= FEATURED_MIN ? []
    : [...listings].sort(byScoreThenNewest).filter((listing) => !skip.has(listing.id)).slice(0, FEATURED_MIN - picked.length);
  return { listings: [...picked, ...fill], editorialIds: picked.map((listing) => listing.id) };
}

export const HERO_MAX = 5;
export type HeroSlide = { listing: PublicListingSummary; label: "Auto de la semana" | "Destacado" | null };

/**
 * Hero: un auto distinto por slide, máximo HERO_MAX. Orden: Auto de la semana → destacados editoriales en su orden
 * (premium y luego destacados) → relleno con los publicados de mayor puntaje (a igual puntaje, el más reciente).
 * Solo la semana y los editoriales llevan etiqueta; el relleno no.
 * Respaldo local: la home usa `hero` de get_home_editorial_selection (BR-36) cuando viene (ver heroFromCards).
 */
export function heroSlides(picks: { weekly: PublicListingSummary | null; premium: PublicListingSummary[]; featured: PublicListingSummary[] }, listings: PublicListingSummary[], max = HERO_MAX): HeroSlide[] {
  const seen = new Set<string>();
  const slides: HeroSlide[] = [];
  const add = (listing: PublicListingSummary, label: HeroSlide["label"]) => {
    if (slides.length >= max || seen.has(listing.id)) return;
    seen.add(listing.id);
    slides.push({ listing, label });
  };
  if (picks.weekly) add(picks.weekly, "Auto de la semana");
  [...picks.premium, ...picks.featured].forEach((listing) => add(listing, "Destacado"));
  [...listings].sort(byScoreThenNewest).forEach((listing) => add(listing, null));
  return slides;
}

const LABEL = { weekly: "Auto de la semana", featured: "Destacado", fill: null } as const;
/** Tarjetas `hero` de BR-36, en su orden, unidas con el resumen público (marca, modelo, año, fotos). */
export function heroFromCards(cards: { id: string; labelType: keyof typeof LABEL }[], listings: PublicListingSummary[], max = HERO_MAX): HeroSlide[] {
  const byId = new Map(listings.map((listing) => [listing.id, listing]));
  return cards.flatMap((card) => {
    const listing = byId.get(card.id);
    return listing ? [{ listing, label: LABEL[card.labelType] }] : [];
  }).slice(0, max);
}

/** Reparto: el hero deja siempre al menos 3 autos para Destacados. hero = mín(5, publicados con foto − 3), mínimo 1. */
export const heroLimit = (publishedWithPhoto: number) => Math.max(1, Math.min(HERO_MAX, publishedWithPhoto - FEATURED_MIN));
