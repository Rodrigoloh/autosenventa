import type { PublishDraft } from "@/lib/br28-draft";
import type { ResultadoLectura } from "@/lib/captura/a-br28";
import type { Asientos } from "@/lib/captura/contrato-br31";
import { normalizar, type LecturaAnuncio } from "@/lib/captura/lector";

/** Equipamiento por categoría (chips de la tarjeta Equipamiento). */
export const EQUIPO: Record<string, string[]> = {
  Confort: ["Asientos de piel", "Asientos eléctricos", "Asientos calefactables", "Clima automático", "Quemacocos", "Techo panorámico", "Volante de piel"],
  Tecnología: ["Apple CarPlay", "Android Auto", "Navegación", "Pantalla táctil", "Sonido premium", "Cargador inalámbrico", "Llave inteligente"],
  Seguridad: ["Cámara de reversa", "Sensores de estacionamiento", "Control crucero", "Crucero adaptativo", "Punto ciego", "Faros LED o xenón"],
  Exterior: ["Rines de aleación", "Faros de niebla", "Barras de techo", "Enganche de remolque"],
};
export const EQUIPO_CATALOGO = Object.values(EQUIPO).flat();

const EQ_TXT: [RegExp, string][] = ([
  ["quemacocos|sunroof", "Quemacocos"], ["panoramic", "Techo panorámico"], ["piel|cuero", "Asientos de piel"], ["asientos electricos", "Asientos eléctricos"],
  ["calefactab", "Asientos calefactables"], ["clima automatico|climatronic|aire automatico", "Clima automático"], ["carplay", "Apple CarPlay"],
  ["android auto", "Android Auto"], ["navegacion|gps", "Navegación"], ["pantalla", "Pantalla táctil"],
  ["bose|harman|burmester|bang|jbl|b&o|sonido premium", "Sonido premium"], ["camara", "Cámara de reversa"], ["sensores", "Sensores de estacionamiento"],
  ["crucero adaptativo|acc", "Crucero adaptativo"], ["crucero", "Control crucero"], ["punto ciego", "Punto ciego"], ["xenon|led", "Faros LED o xenón"],
  ["rines|rin ", "Rines de aleación"], ["niebla", "Faros de niebla"], ["barras", "Barras de techo"],
  ["keyless|llave inteligente|encendido por boton|push start", "Llave inteligente"],
] as const).map(([re, x]) => [new RegExp(re), x]);

const MATERIAL: Record<string, Asientos> = { piel: "piel", tela: "tela", vinipiel: "vinipiel", alcantara: "alcantara", vinil: "vinipiel", gamuza: "alcantara" };
const COMBUSTIBLE: Record<string, string> = { hibrido: "Híbrido", electrico: "Eléctrico" };

export type LecturaExtra = { patch: Partial<PublishDraft>; detectados: ResultadoLectura["detectados"]; asientos: Asientos | null };

/**
 * Lo que publicar-v2 saca del texto además de `lecturaABorrador` (igual que el prototipo): dueños, qué tan original,
 * equipamiento, combustible (híbrido o eléctrico) y el material de los asientos separado del color interior.
 * Solo llena lo vacío. `base` es el resultado de `lecturaABorrador` sobre el mismo borrador.
 */
export function lecturaExtra(lectura: LecturaAnuncio, texto: string, draft: PublishDraft, base: ResultadoLectura, asientosActuales: string): LecturaExtra {
  const patch: Partial<PublishDraft> = {};
  const detectados: ResultadoLectura["detectados"] = {};
  const n = normalizar(texto);
  const marcar = (campo: keyof ResultadoLectura["detectados"], valor: string) => { detectados[campo] = { valor, fragmento: null }; };

  const duenos = /(unico dueno|un solo dueno|1 dueno|primer dueno)/.test(n) ? "1" : /(segundo dueno|2 duenos)/.test(n) ? "2" : /(tercer dueno|3 duenos)/.test(n) ? "3" : "";
  if (duenos && (!draft.knownOwners || draft.knownOwners === "unknown")) { patch.knownOwners = duenos; marcar("knownOwners", duenos === "1" ? "1 · solo yo" : duenos); }

  const hasMods = base.patch.hasMods ?? draft.hasMods;
  if (hasMods !== null && hasMods !== undefined && (!draft.originality || draft.originality === "unknown")) {
    patch.originality = hasMods ? "modified" : "original";
    marcar("originality", hasMods ? "Modificado" : "Original de fábrica");
  }

  const equipo = EQ_TXT.filter(([re]) => re.test(n)).map(([, x]) => x).filter((x) => !draft.equipment.includes(x));
  if (equipo.length) { patch.equipment = [...draft.equipment, ...new Set(equipo)]; marcar("equipment", `${new Set(equipo).size} elementos`); }

  const aspiracion = lectura.campos.aspiracion?.v;
  if (typeof aspiracion === "string" && COMBUSTIBLE[aspiracion] && !draft.fuelType) { patch.fuelType = COMBUSTIBLE[aspiracion]; marcar("fuelType", COMBUSTIBLE[aspiracion]); }

  // «Negro, piel»: el color va a Color interior y el material a Asientos.
  let asientos: Asientos | null = null;
  const interior = base.patch.interiorColor;
  if (interior && interior.includes(", ")) {
    const [color, material] = interior.split(", ");
    const mat = MATERIAL[normalizar(material ?? "")];
    if (color) { patch.interiorColor = color; detectados.interiorColor = { valor: color, fragmento: base.detectados.interiorColor?.fragmento ?? null }; }
    else patch.interiorColor = "";
    if (mat && !asientosActuales) { asientos = mat; detectados.asientos = { valor: material, fragmento: base.detectados.interiorColor?.fragmento ?? null }; }
  }
  return { patch, detectados, asientos };
}
