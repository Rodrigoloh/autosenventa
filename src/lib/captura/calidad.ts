/**
 * Revisión local de calidad de una foto. Solo avisa; nunca bloquea la subida.
 * Las funciones puras trabajan sobre una miniatura en gris de 256 px de lado mayor, igual en el navegador
 * y en el script de calibración (docs/design/captura/README.md, «Calibración del aviso de foto movida»).
 */

/** Lado mayor mínimo antes de avisar. */
export const MIN_LADO_MAYOR = 1200;
/** Brillo medio (0–255) por debajo del cual la foto se ve oscura. */
export const BRILLO_MINIMO = 60;
/**
 * Varianza del Laplaciano (4 vecinos) sobre la miniatura de 256 px. Por debajo, la foto se ve movida o desenfocada.
 * Calibrado en Chromium con 5 fotos nítidas (831–3256) y 5 movidas (150–289); ver la spec.
 */
export const UMBRAL_MOVIDA = 450;
export const LADO_ANALISIS = 256;

export type AvisoCalidad = "resolucion" | "oscura" | "movida";
export const AVISO_TEXTO: Record<AvisoCalidad, string> = {
  resolucion: "Resolución baja",
  oscura: "Muy oscura",
  movida: "Se ve movida",
};

/** Luminancia (Rec. 601) de un búfer RGBA. */
export function grises(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): Float32Array {
  const out = new Float32Array(width * height);
  for (let i = 0; i < out.length; i += 1) out[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  return out;
}

export function brilloMedio(gris: Float32Array): number {
  let sum = 0;
  for (const value of gris) sum += value;
  return gris.length ? sum / gris.length : 0;
}

/** Varianza de la respuesta del Laplaciano de 4 vecinos, sin los bordes. */
export function varianzaLaplaciano(gris: Float32Array, width: number, height: number): number {
  let n = 0, sum = 0, sq = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const v = gris[i - width] + gris[i + width] + gris[i - 1] + gris[i + 1] - 4 * gris[i];
      n += 1; sum += v; sq += v * v;
    }
  }
  if (!n) return 0;
  const mean = sum / n;
  return sq / n - mean * mean;
}

export type Medicion = { ladoMayor: number; brillo: number; nitidez: number };

export function avisosDe(medicion: Medicion): AvisoCalidad[] {
  const avisos: AvisoCalidad[] = [];
  if (medicion.ladoMayor < MIN_LADO_MAYOR) avisos.push("resolucion");
  if (medicion.brillo < BRILLO_MINIMO) avisos.push("oscura");
  // Una foto muy oscura casi no tiene bordes: no se acusa también de movida.
  else if (medicion.nitidez < UMBRAL_MOVIDA) avisos.push("movida");
  return avisos;
}
