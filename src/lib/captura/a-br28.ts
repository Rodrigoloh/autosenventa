/**
 * Adaptador de la lectura del texto pegado a los campos del borrador de BR-28.
 * El lector no conoce el esquema: aquí se traducen sus valores (manual, automatica, Wagon, original…)
 * a los que guarda el asistente. Solo llena campos vacíos.
 */
import { PART_CATEGORIES, type PartCard, type PartCategory, type PublishDraft, type ServiceCard } from "@/lib/br28-draft";
import { MEXICAN_STATES } from "@/lib/mexican-states";
import type { CampoLeido, Detectado, LecturaAnuncio, TipoDetalle } from "./lector";

type Taxonomy = { brands: { id: number; name: string }[]; models: { id: number; name: string; brand_id: number }[] };

/** Campos del asistente que el lector puede llenar. Son las claves del chip DETECTADO. */
export type CampoFicha =
  | "brand" | "model" | "variant" | "year" | "mileage" | "price" | "city" | "stateRegion" | "transmission" | "transmissionSpeeds" | "drivetrain"
  | "bodyStyle" | "engine" | "exteriorColor" | "interiorColor" | "documentType" | "origin" | "plates" | "taxes"
  | "services" | "hasIssues" | "hasMods" | "story"
  // publicar-v2: los llena `lecturaExtra` (src/lib/publicar/lectura-extra.ts).
  | "knownOwners" | "originality" | "equipment" | "fuelType" | "asientos";

export type Hallazgo = { campo: CampoFicha | null; etiqueta: string; valor: string; fragmento: string | null };
export type ResultadoLectura = {
  /** Lo que se vuelca en el borrador: solo campos que estaban vacíos. */
  patch: Partial<PublishDraft>;
  /** Campos llenados, con el fragmento que lo justifica (para el chip y su línea pequeña). */
  detectados: Partial<Record<CampoFicha, { valor: string; fragmento: string | null }>>;
  /** Todo lo leído, también lo que no tiene campo o ya estaba lleno, para «Lo que leí». */
  hallazgos: Hallazgo[];
  notas: string[];
};

const TRANSMISION: Record<string, string> = { manual: "Manual", automatica: "Automática" };
const TRACCION: Record<string, string> = { trasera: "Trasera", delantera: "Delantera", integral: "Integral", "4x4": "4x4" };
const CARROCERIA: Record<string, string> = { "Coupé": "Coupé", "Sedán": "Sedán", Convertible: "Convertible", Hatchback: "Hatchback", SUV: "SUV", Pickup: "Pickup", Wagon: "Vagoneta" };
/** La carta factura no tiene tipo propio en BR-28: se informa y el vendedor elige. */
const FACTURA: Record<string, string> = { original: "original_invoice", refactura: "refactura" };
const ORIGEN: Record<string, string> = { nacional: "national", importado_legalizado: "legalized_import", regularizado: "regularized" };
const TENENCIAS: Record<string, string> = { si: "yes", no: "no" };
const ASPIRACION: Record<string, string> = { turbo: "turbo", biturbo: "biturbo", supercargado: "supercargado", hibrido: "híbrido", electrico: "eléctrico" };
const PARTE = new Map<TipoDetalle, PartCategory>(PART_CATEGORIES.map(([key, label]) => [label as TipoDetalle, key]));

const ETIQUETA: Record<CampoLeido, string> = {
  marca: "Marca", modelo: "Modelo", version: "Versión", anio: "Año", km: "Kilometraje", unidad: "Unidad", precio: "Precio", ciudad: "Ciudad",
  estado: "Estado", transmision: "Transmisión", velocidades: "Velocidades", traccion: "Tracción", carroceria: "Carrocería", cilindros: "Cilindros",
  config: "Configuración", litros: "Litros", aspiracion: "Aspiración", colorExt: "Color exterior", colorInt: "Color interior", volante: "Volante",
  factura: "Factura", origen: "Origen", emplacado: "Emplacado", tenencias: "Tenencias",
};

const norm = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const id = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`);

/** Motor en texto libre a partir de litros, aspiración, cilindros y configuración. «2.0 L turbo, V8». */
function motor(campos: LecturaAnuncio["campos"]): { valor: string; fragmento: string | null } | null {
  const litros = campos.litros?.v, asp = campos.aspiracion?.v, cil = campos.cilindros?.v, conf = campos.config?.v;
  const partes = [
    [typeof litros === "number" ? `${litros.toFixed(1)} L` : null, typeof asp === "string" && asp !== "NA" ? ASPIRACION[asp] ?? asp : null].filter(Boolean).join(" "),
    conf === "V" && cil ? `V${cil}` : conf === "L" && cil ? `${cil} en línea` : conf === "boxer" ? `bóxer${cil ? ` de ${cil}` : ""}` : conf === "rotativo" ? "rotativo"
      : conf === "electrico" ? "eléctrico" : cil ? `${cil} cilindros` : null,
  ].filter(Boolean);
  if (!partes.length) return null;
  return { valor: partes.join(", "), fragmento: (campos.litros ?? campos.aspiracion ?? campos.cilindros ?? campos.config)?.s ?? null };
}

const vacio = (value: unknown) => value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0);

/**
 * Traduce la lectura al borrador. `draft` es el estado actual: un campo con valor no se toca.
 * Marca y modelo se buscan en el catálogo; si no están, van como «Usar "X"» (customBrand / customModel).
 */
export function lecturaABorrador(lectura: LecturaAnuncio, draft: PublishDraft, taxonomy: Taxonomy): ResultadoLectura {
  const patch: Partial<PublishDraft> = {};
  const detectados: ResultadoLectura["detectados"] = {};
  const hallazgos: Hallazgo[] = [];
  const usados = new Set<CampoLeido>();
  const c = lectura.campos;

  const poner = <K extends keyof PublishDraft>(campo: CampoFicha, claves: K[], valores: Pick<PublishDraft, K>, mostrar: string, fuente: Detectado | null | undefined, etiqueta: string) => {
    const libre = claves.every((clave) => vacio(draft[clave]));
    hallazgos.push({ campo: libre ? campo : null, etiqueta, valor: mostrar, fragmento: fuente?.s ?? null });
    if (!libre) return;
    Object.assign(patch, valores);
    detectados[campo] = { valor: mostrar, fragmento: fuente?.s ?? null };
  };
  const leer = (k: CampoLeido) => { usados.add(k); return c[k]; };

  // Marca y modelo
  const marca = leer("marca"), modelo = leer("modelo");
  if (marca && draft.brandId === null && !draft.customBrand) {
    const brand = taxonomy.brands.find((item) => norm(item.name) === norm(String(marca.v)));
    const model = brand && modelo ? taxonomy.models.find((item) => item.brand_id === brand.id && norm(item.name) === norm(String(modelo.v))) : undefined;
    poner("brand", ["brandId", "customBrand"], { brandId: brand?.id ?? null, customBrand: brand ? "" : String(marca.v) }, String(marca.v), marca, "Marca");
    if (modelo) poner("model", ["modelId", "customModel"], { modelId: model?.id ?? null, customModel: model ? "" : String(modelo.v) }, String(modelo.v), modelo, "Modelo");
  } else {
    if (marca) hallazgos.push({ campo: null, etiqueta: "Marca", valor: String(marca.v), fragmento: marca.s });
    if (modelo) hallazgos.push({ campo: null, etiqueta: "Modelo", valor: String(modelo.v), fragmento: modelo.s });
  }

  const texto = (campo: CampoFicha, clave: "variant" | "city" | "exteriorColor" | "interiorColor", k: CampoLeido, etiqueta: string) => {
    const leido = leer(k);
    if (leido) poner(campo, [clave], { [clave]: String(leido.v) } as Pick<PublishDraft, typeof clave>, String(leido.v), leido, etiqueta);
  };
  texto("variant", "variant", "version", "Versión");

  const anio = leer("anio");
  if (anio) poner("year", ["year"], { year: Number(anio.v) }, String(anio.v), anio, "Año");
  const km = leer("km"), unidad = leer("unidad");
  if (km) {
    const mi = unidad?.v === "millas";
    poner("mileage", ["mileage"], { mileage: Number(km.v), mileageUnit: mi ? "mi" : "km" } as Pick<PublishDraft, "mileage">, `${Number(km.v).toLocaleString("es-MX")} ${mi ? "millas" : "km"}`, km, "Kilometraje");
  }
  const precio = leer("precio");
  if (precio) poner("price", ["priceMxn"], { priceMxn: Number(precio.v) }, `$${Number(precio.v).toLocaleString("es-MX")}`, precio, "Precio");
  texto("city", "city", "ciudad", "Ciudad");
  const estado = leer("estado");
  if (estado && (MEXICAN_STATES as readonly string[]).includes(String(estado.v))) poner("stateRegion", ["stateRegion"], { stateRegion: String(estado.v) }, String(estado.v), estado, "Estado");

  const enumerado = (campo: CampoFicha, clave: "transmission" | "drivetrain" | "bodyStyle" | "documentType" | "origin" | "taxes", k: CampoLeido, mapa: Record<string, string>, etiqueta: string, mostrar?: (v: string) => string) => {
    const leido = leer(k);
    if (!leido) return;
    const valor = mapa[String(leido.v)];
    if (!valor) { hallazgos.push({ campo: null, etiqueta, valor: String(leido.v).replace(/_/g, " "), fragmento: leido.s }); return; }
    poner(campo, [clave], { [clave]: valor } as Pick<PublishDraft, typeof clave>, mostrar ? mostrar(valor) : valor, leido, etiqueta);
  };
  enumerado("transmission", "transmission", "transmision", TRANSMISION, "Transmisión");
  const velocidades = leer("velocidades");
  if (velocidades && Number.isInteger(Number(velocidades.v)) && Number(velocidades.v) >= 3 && Number(velocidades.v) <= 10) {
    const n = Number(velocidades.v);
    poner("transmissionSpeeds", ["transmissionSpeeds"], { transmissionSpeeds: n }, `${n} velocidades`, velocidades, "Velocidades");
  } else if (velocidades) hallazgos.push({ campo: null, etiqueta: "Velocidades", valor: String(velocidades.v), fragmento: velocidades.s });
  enumerado("drivetrain", "drivetrain", "traccion", TRACCION, "Tracción");
  enumerado("bodyStyle", "bodyStyle", "carroceria", CARROCERIA, "Carrocería");

  const m = motor(c);
  (["litros", "aspiracion", "cilindros", "config"] as const).forEach((k) => usados.add(k));
  if (m) poner("engine", ["engine"], { engine: m.valor }, m.valor, { v: m.valor, s: m.fragmento }, "Motor");

  texto("exteriorColor", "exteriorColor", "colorExt", "Color exterior");
  texto("interiorColor", "interiorColor", "colorInt", "Color interior");
  enumerado("documentType", "documentType", "factura", FACTURA, "Factura", () => leer("factura")?.v === "original" ? "Factura original" : "Refactura");
  enumerado("origin", "origin", "origen", ORIGEN, "Origen", () => String(leer("origen")?.v).replace(/_/g, " "));
  const emplacado = leer("emplacado");
  if (emplacado && (MEXICAN_STATES as readonly string[]).includes(String(emplacado.v))) poner("plates", ["plates"], { plates: String(emplacado.v) }, String(emplacado.v), emplacado, "Emplacado");
  const tenencias = draft.taxes === "unknown" ? { ...draft, taxes: "" } : draft;
  const tenLeida = leer("tenencias");
  if (tenLeida && TENENCIAS[String(tenLeida.v)]) {
    const libre = vacio(tenencias.taxes);
    const valor = TENENCIAS[String(tenLeida.v)];
    hallazgos.push({ campo: libre ? "taxes" : null, etiqueta: "Tenencias", valor: valor === "yes" ? "Al corriente" : "Con adeudo", fragmento: tenLeida.s });
    if (libre) { patch.taxes = valor; detectados.taxes = { valor: valor === "yes" ? "Al corriente" : "Con adeudo", fragmento: tenLeida.s }; }
  }

  // Lo demás que el lector reconoce pero no tiene campo propio (volante…).
  for (const [k, leido] of Object.entries(c) as [CampoLeido, Detectado][]) {
    if (usados.has(k) || k === "unidad") continue;
    hallazgos.push({ campo: null, etiqueta: ETIQUETA[k], valor: String(leido.v), fragmento: leido.s });
  }

  // Servicios
  if (lectura.servicios.length) {
    const services: ServiceCard[] = lectura.servicios.map((s) => ({
      id: id(), date: s.fecha ?? "", mileage: s.odometro, unit: "km", description: s.descripcion, hasProof: s.comprobante === true, proofName: null,
    }));
    poner("services", ["services"], { services }, `${services.length} ${services.length === 1 ? "servicio" : "servicios"}`, { v: "", s: lectura.servicios[0].descripcion }, "Servicios");
  }

  // Problemas y modificaciones
  const bloque = (campo: "hasIssues" | "hasMods", lista: "flaws" | "mods", leido: LecturaAnuncio["problemas"], etiqueta: string) => {
    if (leido.tiene === null) return;
    const cards: PartCard[] = leido.items.map((item) => ({ id: id(), category: PARTE.get(item.tipo) ?? "other", description: item.descripcion, photoId: null }));
    const mostrar = leido.tiene ? `Sí · ${cards.map((card) => card.description).join("; ")}` : "No";
    poner(campo, [campo], { [campo]: leido.tiene, ...(vacio(draft[lista]) ? { [lista]: cards } : {}) } as Pick<PublishDraft, typeof campo>, mostrar, { v: "", s: leido.s }, etiqueta);
  };
  bloque("hasIssues", "flaws", lectura.problemas, "Problemas conocidos");
  bloque("hasMods", "mods", lectura.mods, "Modificaciones");

  if (lectura.historia) poner("story", ["story"], { story: lectura.historia }, lectura.historia, { v: "", s: null }, "Historia");

  const notas = [...lectura.notas];
  if (c.factura?.v === "carta_factura") notas.push("Mencionas carta factura: elige el tipo de factura en Documentos.");
  return { patch, detectados, hallazgos, notas };
}

/** Qué campo del asistente corresponde a cada `field` de los componentes, para quitar DETECTADO al editar. */
export const CAMPO_DE_PATCH: Partial<Record<keyof PublishDraft, CampoFicha>> = {
  brandId: "brand", customBrand: "brand", modelId: "model", customModel: "model", variant: "variant", year: "year", mileage: "mileage",
  priceMxn: "price", municipalityId: "city", city: "city", stateRegion: "stateRegion", transmission: "transmission", transmissionSpeeds: "transmissionSpeeds", drivetrain: "drivetrain", bodyStyle: "bodyStyle",
  engine: "engine", exteriorColor: "exteriorColor", interiorColor: "interiorColor", documentType: "documentType", origin: "origin",
  plates: "plates", taxes: "taxes", services: "services", knownOwners: "knownOwners", originality: "originality", equipment: "equipment", fuelType: "fuelType", hasIssues: "hasIssues", flaws: "hasIssues", hasMods: "hasMods", mods: "hasMods", story: "story",
};
