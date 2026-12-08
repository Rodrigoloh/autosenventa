import type { StepId } from "@/lib/br28-draft";

/**
 * Orden de las tarjetas de publicar-v2 (igual al prototipo aprobado, docs/design/publicar-v2/prototipo.html):
 * Bienvenida → Cuéntanos → Esto entendimos (si se detectó algo) → Fotos → ¿Qué foto es? (solo desde Fotos)
 * → Lo básico (si falta un obligatorio) → Técnica → Historia → Estado → Equipamiento → Servicios → Papeles → Revisar.
 */
export const SECCIONES = ["Tu auto", "Fotos", "Lo básico", "Técnica", "Historia", "Estado", "Equipo", "Servicios", "Papeles", "Revisar"] as const;

export const TARJETAS = [
  { id: "hola", seccion: -1, boton: "Empezar", saltar: null },
  { id: "cuenta", seccion: 0, boton: "Seguir", saltar: "Prefiero llenarlo a mano" },
  { id: "entendimos", seccion: 0, boton: "Todo bien", saltar: null },
  { id: "fotos", seccion: 1, boton: "Seguir", saltar: "Después" },
  { id: "etiquetar", seccion: 1, boton: "Siguiente foto", saltar: "Terminar después" },
  { id: "basico", seccion: 2, boton: "Seguir", saltar: null },
  { id: "tecnica", seccion: 3, boton: "Seguir", saltar: "Saltar" },
  { id: "historia", seccion: 4, boton: "Seguir", saltar: null },
  { id: "estado", seccion: 5, boton: "Seguir", saltar: null },
  { id: "equipo", seccion: 6, boton: "Seguir", saltar: "Saltar" },
  { id: "servicios", seccion: 7, boton: "Seguir", saltar: "Saltar" },
  { id: "papeles", seccion: 8, boton: "Seguir", saltar: "Saltar" },
  { id: "revisar", seccion: 9, boton: "Enviar a revisión", saltar: null },
] as const;
export type TarjetaId = (typeof TARJETAS)[number]["id"];
export const tarjeta = (id: TarjetaId) => TARJETAS.find((item) => item.id === id)!;
export const esTarjeta = (value: unknown): value is TarjetaId => TARJETAS.some((item) => item.id === value);

/** Lo que decide si una tarjeta condicional aparece. */
export type Condiciones = {
  /** Se leyó el texto y se detectó al menos un dato. */
  hayDetectados: boolean;
  /** Falta algún obligatorio de Lo básico (marca, modelo, año, km, precio, ubicación). */
  faltaBasico: boolean;
  /** Se pidió corregir un dato de Lo básico desde «Esto entendimos» o Revisar. */
  forzarBasico: boolean;
};

export function aparece(id: TarjetaId, c: Condiciones) {
  if (id === "entendimos") return c.hayDetectados;
  // El etiquetador solo se abre desde Fotos (al terminar un lote o con «Seguir» si quedan fotos sin toma).
  if (id === "etiquetar") return false;
  if (id === "basico") return c.forzarBasico || c.faltaBasico || !c.hayDetectados;
  return true;
}

export function siguiente(id: TarjetaId, c: Condiciones): TarjetaId {
  const desde = TARJETAS.findIndex((item) => item.id === id);
  for (let n = desde + 1; n < TARJETAS.length; n += 1) if (aparece(TARJETAS[n].id, c)) return TARJETAS[n].id;
  return "revisar";
}

/** Tarjeta anterior del flujo («Atrás»). Desde el etiquetador se vuelve a Fotos; desde la bienvenida, a ninguna. */
export function anterior(id: TarjetaId, c: Condiciones): TarjetaId | null {
  if (id === "etiquetar") return "fotos";
  const desde = TARJETAS.findIndex((item) => item.id === id);
  for (let n = desde - 1; n >= 0; n -= 1) if (aparece(TARJETAS[n].id, c)) return TARJETAS[n].id;
  return null;
}

/** `listings.last_step` (1–7 de BR-28) para «Continuar donde te quedaste». */
export const PASO_DE: Record<TarjetaId, StepId> = {
  hola: 1, cuenta: 1, entendimos: 1, basico: 1, tecnica: 1, fotos: 2, etiquetar: 2,
  historia: 3, servicios: 4, estado: 5, equipo: 5, papeles: 6, revisar: 7,
};
export const TARJETA_DE_PASO: Record<StepId, TarjetaId> = { 1: "basico", 2: "fotos", 3: "historia", 4: "servicios", 5: "estado", 6: "papeles", 7: "revisar" };

/** Dónde se corrige cada campo de BR-28 (faltantes de Revisar y filas de «Esto entendimos»). */
export const TARJETA_DE_CAMPO: Record<string, TarjetaId> = {
  brand: "basico", model: "basico", variant: "basico", year: "basico", mileage: "basico", price: "basico", location: "basico", city: "basico", stateRegion: "basico",
  transmission: "tecnica", transmissionSpeeds: "tecnica", drivetrain: "tecnica", bodyStyle: "tecnica", engine: "tecnica", fuelType: "tecnica",
  exteriorColor: "tecnica", interiorColor: "tecnica", colors: "tecnica", asientos: "tecnica",
  photos: "fotos", videos: "fotos", video: "fotos", story: "historia", knownOwners: "historia", ownedSince: "historia",
  hasIssues: "estado", flaws: "estado", hasMods: "estado", mods: "estado", originality: "estado", defects: "estado", modifications: "estado",
  equipment: "equipo", services: "servicios", maintenance: "servicios",
  documentType: "papeles", origin: "papeles", plates: "papeles", taxes: "papeles", verification: "papeles", circulationCard: "papeles", insurance: "papeles", documents: "papeles", vin: "papeles", keys: "papeles",
  attestations: "revisar",
};
