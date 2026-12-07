/** Tomas de la galería. Las claves son las del enum `listing_photo_shot` de BR-30. */
export const TOMAS_GUIADAS = [
  ["frente", "Frente ¾"],
  ["perfil", "Perfil"],
  ["trasera", "Trasera"],
  ["interior", "Interior"],
  ["tablero", "Tablero con km"],
  ["motor", "Motor"],
] as const;
export const TOMAS_EXTRA = [
  ["trasera34", "Trasera ¾"],
  ["cajuela", "Cajuela"],
  ["llantas", "Llantas"],
  ["detalle", "Detalle"],
  ["defecto", "Defecto"],
  ["otra", "Otra"],
] as const;
export const TOMAS = [...TOMAS_GUIADAS, ...TOMAS_EXTRA] as const;
export type Toma = (typeof TOMAS)[number][0];
export type TomaGuiada = (typeof TOMAS_GUIADAS)[number][0];
export const TOMA_LABEL = Object.fromEntries(TOMAS) as Record<Toma, string>;
export const esToma = (value: unknown): value is Toma => TOMAS.some(([key]) => key === value);
export const siluetaDe = (toma: Toma | null) => `/captura/${toma && TOMAS_GUIADAS.some(([key]) => key === toma) ? toma : "extras"}.svg`;

/**
 * Portada por omisión: la que eligió el vendedor; si no eligió, Frente ¾ si existe; si no, la primera.
 */
export function portadaPorOmision<T extends { id: string; toma: Toma | null }>(fotos: T[], elegida: string | null): string | null {
  if (elegida && fotos.some((foto) => foto.id === elegida)) return elegida;
  return fotos.find((foto) => foto.toma === "frente")?.id ?? fotos[0]?.id ?? null;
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
