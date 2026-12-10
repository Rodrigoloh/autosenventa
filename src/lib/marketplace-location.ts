import { z } from "zod";

export const MARKETPLACE_RADII = [10, 25, 50, 100, 250, 500] as const;
export type RadiusKm = typeof MARKETPLACE_RADII[number];
const radius = z.custom<RadiusKm>((value) => MARKETPLACE_RADII.some((item) => item === value));
export const municipalityIdSchema = z.string().regex(/^\d{5}$/);
export const marketplaceLocationSchema = z.union([
  z.strictObject({ stateId: z.string().regex(/^(0[1-9]|[12][0-9]|3[0-2])$/) }),
  z.strictObject({ municipalityId: municipalityIdSchema, radiusKm: radius }),
  z.strictObject({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), radiusKm: radius }),
]);
export type MarketplaceLocation = z.infer<typeof marketplaceLocationSchema>;
export type MunicipalitySuggestion = { id: string; name: string; state: string };

/** Las 16 alcaldías de la CDMX (INEGI 09002–09017). La búsqueda por nombre topa en 12 y «cdmx» no coincide con nada. */
export const CDMX_ALCALDIAS: MunicipalitySuggestion[] = ([
  ["09010", "Álvaro Obregón"], ["09002", "Azcapotzalco"], ["09014", "Benito Juárez"], ["09003", "Coyoacán"],
  ["09004", "Cuajimalpa de Morelos"], ["09015", "Cuauhtémoc"], ["09005", "Gustavo A. Madero"], ["09006", "Iztacalco"],
  ["09007", "Iztapalapa"], ["09008", "La Magdalena Contreras"], ["09016", "Miguel Hidalgo"], ["09009", "Milpa Alta"],
  ["09011", "Tláhuac"], ["09012", "Tlalpan"], ["09017", "Venustiano Carranza"], ["09013", "Xochimilco"],
] as const).map(([id, name]) => ({ id, name, state: "Ciudad de México" }));

const sinAcentos = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase().replace(/[.\s]+/g, " ").trim();
/** «Ciudad de México», «CDMX», «DF», «México DF»… */
export const isCdmxQuery = (query: string) => ["ciudad de mexico", "cdmx", "df", "d f", "mexico df", "cd de mexico", "cd mexico"].includes(sinAcentos(query));
/** Estado corto para mostrar: «CDMX». */
export const shortState = (state: string) => (state === "Ciudad de México" ? "CDMX" : state);
