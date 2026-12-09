/**
 * Imágenes de las tarjetas de Explorar: public/home/explorar/<slug>.jpg (1600×1200, 4:3, < 400 KB).
 * Lista y medidas en docs/design/home-imagenes.md. Si el archivo falta, la tarjeta usa la foto de un anuncio.
 */
const STYLE_SLUGS: Record<string, string> = {
  "Coupé": "coupe", "Sedán": "sedan", "Convertible": "convertible", "Hatchback": "hatchback",
  "SUV": "suv", "Pickup": "pickup", "Vagoneta": "wagon", "Otro": "otro",
};

export function exploreImageSlug(tab: "estilo" | "presupuesto" | "epoca", key: string) {
  if (tab === "estilo") return STYLE_SLUGS[key] ?? key.normalize("NFD").replace(/[̀-ͯ]/gu, "").toLowerCase();
  return `${tab === "epoca" ? "epoca" : "presupuesto"}-${key}`;
}

export const exploreImagePath = (slug: string) => `/home/explorar/${slug}.jpg`;
