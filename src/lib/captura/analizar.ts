/**
 * Revisión local de una foto en el navegador: miniatura de 768 px para la interfaz y medición de calidad sobre una
 * copia en gris de 256 px. Es el mismo código que usa scripts/captura/calibrar-movida.mts dentro de Chromium.
 */
import { avisosDe, brilloMedio, grises, LADO_ANALISIS, varianzaLaplaciano, type AvisoCalidad } from "./calidad";

export const THUMB_EDGE = 768;

/** Si el navegador no puede abrir la foto (HEIC en Chrome, por ejemplo) devuelve null. `nitidez` va para calibrar. */
export async function analizarFoto(file: File): Promise<{ preview: string; avisos: AvisoCalidad[]; width: number; height: number; nitidez: number; brillo: number } | null> {
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch { return null; }
  const draw = (edge: number) => {
    const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d", { willReadFrequently: edge === LADO_ANALISIS });
    // Reducción con filtro: sin él, el submuestreo agrega bordes falsos y una foto movida parece nítida.
    if (context) context.imageSmoothingQuality = "high";
    context?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { canvas, context };
  };
  const small = draw(LADO_ANALISIS);
  const pixels = small.context?.getImageData(0, 0, small.canvas.width, small.canvas.height).data;
  const gris = pixels ? grises(pixels, small.canvas.width, small.canvas.height) : new Float32Array();
  const medicion = {
    ladoMayor: Math.max(bitmap.width, bitmap.height),
    brillo: brilloMedio(gris),
    nitidez: varianzaLaplaciano(gris, small.canvas.width, small.canvas.height),
  };
  const avisos = avisosDe(medicion);
  const thumb = draw(THUMB_EDGE);
  const blob = await new Promise<Blob | null>((resolve) => thumb.canvas.toBlob(resolve, "image/jpeg", 0.8));
  const result = { preview: blob ? URL.createObjectURL(blob) : URL.createObjectURL(file), avisos, width: bitmap.width, height: bitmap.height, nitidez: medicion.nitidez, brillo: medicion.brillo };
  bitmap.close();
  return result;
}

