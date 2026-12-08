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

export type TomaBr32 =
  | "frente" | "trasera34" | "lateral" | "asientos_delanteros" | "tablero" | "motor"
  | "frente_recto" | "trasera" | "lateral_izq" | "lateral_der" | "asientos_traseros" | "cajuela" | "rines" | "llantas" | "abajo"
  | "detalle" | "defecto" | "otra";

type Def = readonly [TomaBr32, string, string];

export const TOMAS_OBLIGATORIAS: readonly Def[] = [
  ["frente", "Frente ¾", "De frente y un poco de lado, a la altura de los faros."],
  ["trasera34", "Trasera ¾", "Desde atrás y de lado, que se vea el costado y la cola."],
  ["lateral", "Lateral", "De lado completo, con todo el auto en cuadro."],
  ["asientos_delanteros", "Asientos delanteros", "Desde la puerta del conductor: volante y asientos."],
  ["tablero", "Tablero", "Con el auto encendido, que se lean los kilómetros."],
  ["motor", "Motor", "Con el cofre abierto, de frente."],
];

export const TOMAS_RECOMENDADAS_BR32: readonly Def[] = [
  ["frente_recto", "Frente", "Justo de frente, centrado."],
  ["trasera", "Trasera", "Justo desde atrás, centrado."],
  ["lateral_izq", "Lateral izquierdo", "El costado del conductor completo."],
  ["lateral_der", "Lateral derecho", "El costado del copiloto completo."],
  ["asientos_traseros", "Asientos traseros", "Desde la puerta trasera abierta."],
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

export const TODAS_BR32: readonly Def[] = [...TOMAS_OBLIGATORIAS, ...TOMAS_RECOMENDADAS_BR32, ...TOMAS_LIBRES];
export const NOMBRE_BR32 = Object.fromEntries(TODAS_BR32.map(([k, l]) => [k, l])) as Record<TomaBr32, string>;
export const GUIA_BR32 = Object.fromEntries(TODAS_BR32.map(([k, , g]) => [k, g])) as Record<TomaBr32, string>;
export const esTomaBr32 = (value: unknown): value is TomaBr32 => TODAS_BR32.some(([k]) => k === value);

/** TODO(BR-32): la toma de BR-30 que se guarda hoy en `listing_media.shot`. */
export const TOMA_SERVIDOR: Record<TomaBr32, Toma> = {
  frente: "frente", trasera34: "trasera34", lateral: "perfil", asientos_delanteros: "interior", tablero: "tablero", motor: "motor",
  frente_recto: "otra", trasera: "trasera", lateral_izq: "otra", lateral_der: "otra", asientos_traseros: "otra", cajuela: "cajuela",
  rines: "otra", llantas: "llantas", abajo: "otra", detalle: "detalle", defecto: "defecto", otra: "otra",
};

/** Lee la toma de BR-32: la del navegador si sigue correspondiendo a lo guardado; si no, la de BR-30 traducida. */
export function tomaBr32(shot: string | null | undefined, local: string | undefined): TomaBr32 | null {
  if (esTomaBr32(local) && TOMA_SERVIDOR[local] === shot) return local;
  if (!shot) return null;
  if (shot === "perfil") return "lateral";
  if (shot === "interior") return "asientos_delanteros";
  return esTomaBr32(shot) ? shot : null;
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
