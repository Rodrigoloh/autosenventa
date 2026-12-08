import type { Toma } from "@/lib/captura/tomas";

/**
 * Contrato de BR-32 tal como lo usa el asistente publicar-v3, con un puente local mientras Codex lo entrega.
 *
 * TODO(BR-32): cuando llegue el merge de BR-32, borrar el puente:
 *  - Tomas: guardar la clave de BR-32 tal cual en `listing_media.shot` (hoy se guarda la toma de BR-30 más cercana,
 *    `TOMA_SERVIDOR`, y la clave exacta queda en el navegador: `publish-local.br32.tomas`).
 *  - Historia: «uso» va a su columna (hoy: `publish-local.br32.uso`). Historia de propiedad y motivo de venta ya
 *    tienen columna (`ownership_history`, `sale_reason`).
 *  - Originalidad «restomod»: hoy se guarda como `heavily_modified` y el navegador recuerda que era restomod.
 *  - Fotos de detalles y modificaciones (hasta 4): hoy solo la primera de un detalle llega a `listing_flaws.photo_id`;
 *    el resto vive en el navegador (`publish-local.br32.fotos`).
 *  - Autoaprobación del superadmin: `SUPERADMIN_AUTOAPROBACION` se apaga hasta que exista el RPC.
 */

/** Valores de `listing_photo_shot` en BR-32 (docs/BR32_CONTRATO_CC.md): frente → frente34, perfil → lateral_izq, interior → asientos_del. */
export type TomaBr32 =
  | "frente34" | "trasera34" | "lateral_izq" | "lateral_der" | "asientos_del" | "tablero" | "motor"
  | "frente" | "trasera" | "asientos_tras" | "cajuela" | "rines" | "llantas" | "abajo"
  | "detalle" | "defecto" | "otra";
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

/** TODO(BR-32): la toma de BR-30 que se guarda hoy en `listing_media.shot`; con el merge, la clave va tal cual. */
export const TOMA_SERVIDOR: Record<TomaBr32, Toma> = {
  frente34: "frente", trasera34: "trasera34", lateral_izq: "perfil", lateral_der: "otra", asientos_del: "interior", tablero: "tablero", motor: "motor",
  frente: "otra", trasera: "trasera", asientos_tras: "otra", cajuela: "cajuela", rines: "otra", llantas: "llantas", abajo: "otra",
  detalle: "detalle", defecto: "defecto", otra: "otra",
};

/** Lee la toma de BR-32: la del navegador si sigue correspondiendo a lo guardado; si no, la de BR-30 traducida. */
export function tomaBr32(shot: string | null | undefined, local: string | undefined): TomaBr32 | null {
  if (esTomaBr32(local) && TOMA_SERVIDOR[local] === shot) return local;
  if (!shot) return null;
  const deBr30: Record<string, TomaBr32> = { frente: "frente34", perfil: "lateral_izq", interior: "asientos_del" };
  return deBr30[shot] ?? (esTomaBr32(shot) ? shot : null);
}

/** «¿Qué tan original es?» con Restomod (BR-32). */
export const ORIGINALIDAD = [["original", "Original de fábrica"], ["mostly_original", "Casi original"], ["restomod", "Restomod"], ["modified", "Modificado"], ["heavily_modified", "Muy modificado"]] as const;
/** TODO(BR-32): restomod se guarda como muy modificado hasta que exista el valor. */
export const originalidadServidor = (value: string) => (value === "restomod" ? "heavily_modified" : value);

export const FOTOS_POR_TARJETA = 4;

/** TODO(BR-32): encender cuando exista el RPC de autoaprobación. */
export const SUPERADMIN_AUTOAPROBACION = false;

/** «Publicar (autoaprobación)»: superadmin y anuncio propio (BR-32). Staff y admin nunca lo ven. */
export const puedeAutoaprobar = (viewer: { id: string; role: string }, ownerId: string) =>
  SUPERADMIN_AUTOAPROBACION && viewer.role === "superadmin" && viewer.id === ownerId;
