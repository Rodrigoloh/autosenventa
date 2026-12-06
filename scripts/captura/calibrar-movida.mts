// Calibra UMBRAL_MOVIDA: npx tsx scripts/captura/calibrar-movida.mts <carpeta con r1..r12.jpg>
// Las 5 primeras se miden tal cual (nítidas); las otras 5 con un barrido horizontal de 41 px (movidas).
import sharp, { type Sharp } from "sharp";
import { brilloMedio, grises, varianzaLaplaciano, LADO_ANALISIS } from "../../src/lib/captura/calidad";
const dir = process.argv[2];
const medir = async (img: Sharp) => {
  const { data, info } = await img.resize(LADO_ANALISIS, LADO_ANALISIS, { fit: "inside" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const g = grises(new Uint8Array(data), info.width, info.height);
  return { brillo: Math.round(brilloMedio(g)), nitidez: Math.round(varianzaLaplaciano(g, info.width, info.height)) };
};
// Movida: kernel horizontal de 41 px sobre la foto a 1600 px (sacudida de la mano al disparar).
const k = 41, motion = { width: k, height: 3, kernel: [...Array(k).fill(0), ...Array(k).fill(1), ...Array(k).fill(0)], scale: k };
for (const f of ["r1", "r2", "r3", "r7", "r11"]) console.log("nítida", f, await medir(sharp(`${dir}/${f}.jpg`)));
for (const f of ["r12", "r4", "r5", "r8", "r9"]) console.log("movida", f, await medir(sharp(`${dir}/${f}.jpg`).resize(1600).convolve(motion)), "· original", await medir(sharp(`${dir}/${f}.jpg`)));
