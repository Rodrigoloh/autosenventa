import { normalizar } from "@/lib/captura/lector";

/**
 * «Para enriquecerla» (publicar-v2): temas que ya cubre la historia, frases que se pueden sumar con lo que el vendedor
 * ya contestó en otras tarjetas, y dos arreglos (texto en mayúsculas; precio y contacto). Misma lógica que el prototipo.
 */
export const TEMAS: readonly (readonly [string, RegExp, string])[] = [
  ["Cómo llegó a ti", /(lo compre|compre|adquiri|llego a mi|herede|me lo regal|lo tengo desde|desde 20\d\d|desde hace|lo traje|lo importe)/, "Lo compré en "],
  ["Cuántos dueños", /(dueno|primera mano|segunda mano|unico propietario)/, "Ha tenido "],
  ["Para qué lo usas", /(lo uso|lo usaba|lo usamos|uso diario|diario|fines? de semana|carretera|en ciudad|poco uso|garage|cochera|guardado|techado)/, "Lo uso "],
  ["Qué le has hecho", /(servicio|mantenimiento|afinacion|aceite|agencia|bitacora)/, "Sus servicios "],
  ["Qué detalles tiene", /(detalle|rayon|golpe|falla|impecable|sin detalles|cero detalles)/, "Como detalle, "],
  ["Por qué lo vendes", /(lo vendo porque|vendo porque|por que lo vendo|la razon|el motivo|me cambio|me mudo|compre otro|ya no lo uso|necesito)/, "Lo vendo porque "],
];

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const fechaCorta = (fecha: string) => { const [y, m] = fecha.split("-"); return m ? `${MESES[Number(m) - 1]} ${y}` : y; };

export type Contexto = {
  knownOwners: string;
  ownedSince: string;
  services: { date: string; hasProof: boolean }[];
  equipment: string[];
  hasMods: boolean | null;
  mods: { description: string }[];
  hasIssues: boolean | null;
};

const DUENOS: Record<string, string> = { "1": "Soy su primer dueño.", "2": "Soy su segundo dueño.", "3": "Soy su tercer dueño.", "4": "Ha tenido varios dueños.", "4+": "Ha tenido varios dueños." };

/** Frases con lo que ya contestó en otras tarjetas y la historia todavía no dice. */
export function frasesSumables(historia: string, c: Contexto): string[] {
  const n = normalizar(historia);
  const f: string[] = [];
  if (DUENOS[c.knownOwners] && !/dueno|mano/.test(n)) f.push(DUENOS[c.knownOwners]);
  const desde = c.ownedSince.slice(0, 4);
  if (desde && !/desde 20\d\d|lo tengo desde|lo compre en/.test(n)) f.push(`Es mío desde ${desde}.`);
  if (c.services.length && !/servicio|mantenimiento/.test(n)) {
    const ultimo = c.services.filter((s) => s.date).sort((a, b) => b.date.localeCompare(a.date))[0];
    f.push(`Tiene ${c.services.length === 1 ? "un servicio registrado" : `${c.services.length} servicios registrados`}${ultimo ? `, el más reciente en ${fechaCorta(ultimo.date.slice(0, 7))}` : ""}${c.services.some((s) => s.hasProof) ? ", con comprobantes" : ""}.`);
  }
  const equipo = c.equipment.filter((x) => !n.includes(normalizar(x).split(" ")[0]));
  if (equipo.length) f.push(`Viene con ${equipo.slice(0, 4).map((x) => x.toLowerCase()).join(", ").replace(/, ([^,]*)$/, " y $1")}.`);
  if (c.hasMods === false && !/original/.test(n)) f.push("Está original, sin modificaciones.");
  const mods = c.mods.filter((x) => x.description.trim());
  if (c.hasMods && mods.length && !/(modific|rines|escape|suspension)/.test(n)) f.push(`Tiene estas modificaciones: ${mods.map((x) => x.description.toLowerCase()).join("; ")}.`);
  if (c.hasIssues === false && !/(detalle|impecable)/.test(n)) f.push("No tiene detalles que reportar.");
  return f;
}

/** Más del 60 % de las letras en mayúsculas (con al menos 40 letras). */
export function estaGritando(texto: string) {
  const letras = (texto.match(/[A-Za-zÁÉÍÓÚÑáéíóúñ]/g) || []).length;
  const mayus = (texto.match(/[A-ZÁÉÍÓÚÑ]/g) || []).length;
  return letras > 40 && mayus / letras > 0.6;
}

const RUIDO = /(\$\s*\d|precio|whats|inbox|(?<!\d)(?:\d[\s-]?){10}(?!\d))/i;
const RUIDO_FRASE = /(\$\s*\d|precio|whats|inbox|(?<!\d)(?:\d[\s-]?){10}(?!\d)|a tratar|negociable)/i;
/** Precio o teléfono dentro de la historia (ya salen en el anuncio). */
export const tieneRuido = (texto: string) => RUIDO.test(texto);

export const aTextoNormal = (texto: string) => texto.toLowerCase()
  .replace(/(^|[.!?]\s+|\n)([a-záéíóúñ])/g, (_x, a: string, b: string) => a + b.toUpperCase())
  .replace(/\b(vw|bmw|gti|gt|amg|rs|suv|km|mxn|nl|cdmx|a\/c)\b/gi, (m) => m.toUpperCase());

export const quitarRuido = (texto: string) => texto.split(/(?<=[.!?\n])\s*/).filter((x) => !RUIDO_FRASE.test(x)).join(" ").replace(/\s{2,}/g, " ").trim();

/**
 * Qué hace cada tema en la tarjeta Historia (publicar-v3, BR-32): abrir su propio campo, el desplegable de dueños o
 * llevar a la tarjeta donde se contesta. Ninguno pega su encabezado dentro de la historia.
 */
export const ACCION_TEMA: Record<string, { campo: "ownershipHistory" | "saleReason" | "usage"; placeholder: string } | { duenos: true } | { tarjeta: "estado" | "servicios" }> = {
  "Cómo llegó a ti": { campo: "ownershipHistory", placeholder: "Ej. lo compré en 2019 a un coleccionista de Monterrey…" },
  "Cuántos dueños": { duenos: true },
  "Para qué lo usas": { campo: "usage", placeholder: "Ej. fines de semana y carretera; duerme techado." },
  "Qué le has hecho": { tarjeta: "servicios" },
  "Qué detalles tiene": { tarjeta: "estado" },
  "Por qué lo vendes": { campo: "saleReason", placeholder: "Ej. compré una camioneta para la familia." },
};

/** Agrega al final: un tema (párrafo nuevo con su inicio) o frases (en la misma línea). */
export function agregar(texto: string, extra: string, parrafo: boolean) {
  const v = texto.replace(/\s+$/, "");
  if (!v) return extra;
  const cierre = /[.!?]$/.test(v) ? "" : ".";
  return `${v}${cierre}${parrafo ? "\n\n" : " "}${extra}`;
}

export function temasDe(historia: string) {
  const n = normalizar(historia);
  return TEMAS.map(([etiqueta, re, inicio]) => ({ etiqueta, inicio, ok: re.test(n) }));
}
