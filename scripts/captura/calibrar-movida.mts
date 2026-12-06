// Calibra UMBRAL_MOVIDA con el mismo código que corre en el teléfono (src/lib/captura/analizar.ts) dentro de Chromium.
// Uso: npx tsx scripts/captura/calibrar-movida.mts <carpeta> nitida1.jpg … nitida5.jpg -- movida1.jpg … movida5.jpg
// Las «movidas» se generan aquí: barrido diagonal del 2.5 % del ancho (sacudida de la mano al disparar).
import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [dir, ...rest] = process.argv.slice(2);
const corte = rest.indexOf("--");
const nitidas = rest.slice(0, corte), base = rest.slice(corte + 1);
const tmp = await mkdtemp(join(tmpdir(), "calibrar-"));

async function mover(file: string, out: string) {
  const img = sharp(join(dir, file)).resize(2400, 2400, { fit: "inside" });
  const k = 2 * Math.round(2400 * 0.025 / 2) + 1; // 61 px
  const kernel = Array.from({ length: k * k }, (_, i) => (Math.floor(i / k) === i % k ? 1 : 0));
  await img.convolve({ width: k, height: k, kernel, scale: k }).jpeg({ quality: 88 }).toFile(out);
}
const movidas = await Promise.all(base.map(async (file, i) => { const out = join(tmp, `movida-${i}.jpg`); await mover(file, out); return out; }));

const bundle = await build({ entryPoints: ["src/lib/captura/analizar.ts"], bundle: true, format: "iife", globalName: "Analizar", write: false });
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent("<input type=file>");
await page.addScriptTag({ content: bundle.outputFiles[0].text });
async function medir(path: string) {
  await page.setInputFiles("input", path);
  return page.evaluate(async () => {
    const file = (document.querySelector("input") as HTMLInputElement).files![0];
    const r = await (window as unknown as { Analizar: { analizarFoto: (f: File) => Promise<{ nitidez: number; brillo: number; avisos: string[] }> } }).Analizar.analizarFoto(file);
    return { nitidez: Math.round(r.nitidez), brillo: Math.round(r.brillo), avisos: r.avisos };
  });
}
for (const f of nitidas) console.log("nítida", f, await medir(join(dir, f)));
for (const [i, f] of movidas.entries()) console.log("movida", base[i], await medir(f));
await browser.close();
