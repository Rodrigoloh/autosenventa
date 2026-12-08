import type { Toma } from "@/lib/captura/tomas";

/** Guía de tomas y opciones de BR-32 (docs/BR32_CONTRATO_CC.md) tal como las presenta el asistente publicar-v3. */

/** Valores de `listing_photo_shot` en BR-32 (docs/BR32_CONTRATO_CC.md): frente → frente34, perfil → lateral_izq, interior → asientos_del. */
export type TomaBr32 = Toma;
/** Ranura de la guía: una toma, o «Lateral», que cumple con cualquiera de los dos laterales. */
export type RanuraBr32 = TomaBr32 | "lateral";

type Def<K extends string = TomaBr32> = readonly [K, string, string];

export const TOMAS_OBLIGATORIAS: readonly Def<RanuraBr32>[] = [
  ["frente34", "Frente ¾", "De frente y un poco de lado, a la altura de los faros."],
  ["trasera34", "Trasera ¾", "Desde atrás y de lado, que se vea el costado y la cola."],
  ["lateral", "Lateral", "De lado completo, con todo el auto en cuadro."],
  ["asientos_del", "Asientos delanteros", "Desde la puerta del conductor: volante y asientos."],
  ["tablero", "Tablero", "Con el auto encendido, que se lean los kilómetros."],
  ["motor", "Motor", "Con el cofre abierto, de frente."],
];

export const TOMAS_RECOMENDADAS_BR32: readonly Def[] = [
  ["frente", "Frente", "Justo de frente, centrado."],
  ["trasera", "Trasera", "Justo desde atrás, centrado."],
  ["lateral_izq", "Lateral izquierdo", "El costado del conductor completo."],
  ["lateral_der", "Lateral derecho", "El costado del copiloto completo."],
  ["asientos_tras", "Asientos traseros", "Desde la puerta trasera abierta."],
  ["cajuela", "Cajuela", "Abierta, que se vea el espacio."],
  ["rines", "Rines", "Un rin de cerca, de frente."],
  ["llantas", "Llantas", "La banda de rodamiento, para ver su vida."],
  ["abajo", "Abajo", "Debajo del auto, para ver chasis y fugas."],
];

export const TOMAS_LIBRES: readonly Def[] = [
  ["detalle", "Detalle", "Un detalle que quieras mostrar."],
  ["defecto", "Defecto", "Un rayón, golpe o falla, de cerca."],
  ["otra", "Otra", "Cualquier otra foto."],
];

/** Todas las tomas que se pueden asignar (el etiquetador las muestra todas). */
export const TODAS_BR32: readonly Def[] = [
  ...TOMAS_OBLIGATORIAS.filter((def): def is Def => def[0] !== "lateral"), ...TOMAS_RECOMENDADAS_BR32, ...TOMAS_LIBRES,
];
export const NOMBRE_BR32 = Object.fromEntries([...TOMAS_OBLIGATORIAS, ...TODAS_BR32].map(([k, l]) => [k, l])) as Record<RanuraBr32, string>;
export const GUIA_BR32 = Object.fromEntries([...TOMAS_OBLIGATORIAS, ...TODAS_BR32].map(([k, , g]) => [k, g])) as Record<RanuraBr32, string>;
export const esTomaBr32 = (value: unknown): value is TomaBr32 => TODAS_BR32.some(([k]) => k === value);
/** La ranura «Lateral» se cumple con cualquiera de los dos; al pedirla se sugiere el izquierdo. */
export const cumpleRanura = (ranura: RanuraBr32, toma: TomaBr32 | null) => ranura === "lateral" ? toma === "lateral_izq" || toma === "lateral_der" : toma === ranura;
export const tomaDeRanura = (ranura: RanuraBr32): TomaBr32 => (ranura === "lateral" ? "lateral_izq" : ranura);

/** Toma guardada en `listing_media.shot`, ya con las claves de BR-32. */
export const tomaBr32 = (shot: string | null | undefined): TomaBr32 | null => (esTomaBr32(shot) ? shot : null);

/** «¿Qué tan original es?» con Restomod (BR-32). */
export const ORIGINALIDAD = [["original", "Original de fábrica"], ["mostly_original", "Casi original"], ["restomod", "Restomod"], ["modified", "Modificado"], ["heavily_modified", "Muy modificado"]] as const;
export const FOTOS_POR_TARJETA = 4;

/** «Publicar (autoaprobación)»: superadmin y anuncio propio (BR-32). Staff y admin nunca lo ven. */
export const puedeAutoaprobar = (viewer: { id: string; role: string }, ownerId: string) => viewer.role === "superadmin" && viewer.id === ownerId;
