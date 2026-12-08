/** Tomas de la galería: las claves del enum `listing_photo_shot` de BR-32 (docs/BR32_CONTRATO_CC.md). */
export const TOMAS = [
  ["frente34", "Frente ¾"], ["trasera34", "Trasera ¾"], ["lateral_izq", "Lateral izquierdo"], ["lateral_der", "Lateral derecho"],
  ["asientos_del", "Asientos delanteros"], ["tablero", "Tablero"], ["motor", "Motor"],
  ["frente", "Frente"], ["trasera", "Trasera"], ["asientos_tras", "Asientos traseros"], ["cajuela", "Cajuela"],
  ["rines", "Rines"], ["llantas", "Llantas"], ["abajo", "Abajo"],
  ["detalle", "Detalle"], ["defecto", "Defecto"], ["otra", "Otra"],
] as const;
export type Toma = (typeof TOMAS)[number][0];
export const TOMA_LABEL = Object.fromEntries(TOMAS) as Record<Toma, string>;
export const esToma = (value: unknown): value is Toma => TOMAS.some(([key]) => key === value);

/**
 * Portada por omisión: la que eligió el vendedor; si no eligió, Frente ¾ si existe; si no, la primera.
 */
export function portadaPorOmision<T extends { id: string; toma: Toma | null }>(fotos: T[], elegida: string | null): string | null {
  if (elegida && fotos.some((foto) => foto.id === elegida)) return elegida;
  return fotos.find((foto) => foto.toma === "frente34")?.id ?? fotos[0]?.id ?? null;
}

/** Siguiente foto sin toma después de `desde` (dando la vuelta), o null si ya todas tienen. */
export function siguienteSinToma<T extends { id: string; toma: Toma | null }>(fotos: T[], desde: string | null): string | null {
  const start = desde ? fotos.findIndex((foto) => foto.id === desde) + 1 : 0;
  for (let k = 0; k < fotos.length; k += 1) {
    const foto = fotos[(start + k) % fotos.length];
    if (!foto.toma && foto.id !== desde) return foto.id;
  }
  return null;
}
