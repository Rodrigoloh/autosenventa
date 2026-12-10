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

/** Estados con su clave INEGI (BR-35: `location = { stateId }`). `aliases`: cómo se escriben en la búsqueda. */
export const MEXICO_STATES = ([
  ["01", "Aguascalientes", []], ["02", "Baja California", ["bc"]], ["03", "Baja California Sur", ["bcs"]], ["04", "Campeche", []],
  ["05", "Coahuila", ["coahuila de zaragoza"]], ["06", "Colima", []], ["07", "Chiapas", []], ["08", "Chihuahua", []],
  ["09", "Ciudad de México", ["cdmx", "df", "d f", "mexico df", "cd de mexico", "cd mexico"]], ["10", "Durango", []], ["11", "Guanajuato", ["gto"]],
  ["12", "Guerrero", []], ["13", "Hidalgo", []], ["14", "Jalisco", ["jal"]], ["15", "Estado de México", ["edomex", "edo mex", "edo de mex", "mexico"]],
  ["16", "Michoacán", ["michoacan de ocampo"]], ["17", "Morelos", []], ["18", "Nayarit", []], ["19", "Nuevo León", ["nl", "n l", "nvo leon"]],
  ["20", "Oaxaca", []], ["21", "Puebla", []], ["22", "Querétaro", ["qro"]], ["23", "Quintana Roo", ["qroo"]], ["24", "San Luis Potosí", ["slp"]],
  ["25", "Sinaloa", []], ["26", "Sonora", []], ["27", "Tabasco", []], ["28", "Tamaulipas", []], ["29", "Tlaxcala", []],
  ["30", "Veracruz", ["veracruz de ignacio de la llave"]], ["31", "Yucatán", []], ["32", "Zacatecas", []],
] as const).map(([id, name, aliases]) => ({ id, name, aliases: aliases as readonly string[] }));
export type MexicoState = (typeof MEXICO_STATES)[number];

/** «Toda la CDMX», «Todo Nuevo León», «Todo el Estado de México». */
export function wholeStateLabel(stateId: string) {
  const state = MEXICO_STATES.find((item) => item.id === stateId);
  if (!state) return "";
  if (state.id === "09") return "Toda la CDMX";
  if (state.id === "15") return "Todo el Estado de México";
  return `Todo ${state.name}`;
}

/** Estados que coinciden con lo escrito: nombre que empieza con el texto (desde 3 letras) o alias exacto. */
export function matchStates(query: string): MexicoState[] {
  const q = sinAcentos(query);
  if (q.length < 2) return [];
  return MEXICO_STATES.filter((state) => state.aliases.includes(q) || (q.length >= 3 && sinAcentos(state.name).startsWith(q)));
}

/** Ubicación elegida en un filtro: municipio con radio (BR-23) o estado completo (BR-35). `name` solo es para mostrar. */
export type PlaceChoice =
  | { municipalityId: string; radiusKm: RadiusKm; name: string | null }
  | { stateId: string; name: string | null };
