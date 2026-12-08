import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { leer, marcas, modelos } from "../src/lib/captura/lector";

type Caso = { texto: string; esperado: Record<string, string | number>; problemas: boolean | null; mods: boolean | null; servicios: number };
const casos: Caso[] = JSON.parse(readFileSync("docs/design/publicar-v2/lector.casos.json", "utf8"));

casos.forEach((caso, index) => {
  test(`caso ${index + 1}: ${caso.texto.split("\n")[0]}`, () => {
    const out = leer(caso.texto);
    const campos = Object.fromEntries(Object.entries(out.campos).map(([key, value]) => [key, value!.v]));
    assert.deepEqual(campos, caso.esperado);
    assert.equal(out.problemas.tiene, caso.problemas);
    assert.equal(out.mods.tiene, caso.mods);
    assert.equal(out.servicios.length, caso.servicios);
  });
});

test("cada campo detectado trae el fragmento original o null", () => {
  const out = leer(casos[0].texto);
  for (const value of Object.values(out.campos)) assert.ok(value!.s === null || casos[0].texto.replace(/\s+/g, " ").includes(value!.s.replace(/…/g, "").trim()));
});

test("texto vacío no detecta nada", () => {
  assert.deepEqual(leer(""), { campos: {}, servicios: [], problemas: { tiene: null, items: [], s: null }, mods: { tiene: null, items: [], s: null }, historia: null, notas: [] });
});

test("el porte devuelve exactamente lo mismo que lector.js en todos los casos", async () => {
  const { createRequire } = await import("node:module");
  const original = createRequire(import.meta.url)("../docs/design/publicar-v2/lector.js") as { leer: typeof leer; marcas: () => string[]; modelos: (m: string) => string[] };
  for (const caso of [...casos.map((c) => c.texto), MAYUSCULAS]) assert.deepEqual(leer(caso), original.leer(caso));
  assert.deepEqual(marcas(), original.marcas());
  for (const marca of marcas()) assert.deepEqual(modelos(marca), original.modelos(marca));
});

const MAYUSCULAS = [
  "VENDO VW GOLF GTI 2017, MUY CUIDADO",
  "85,000 KM, ESTANDAR 6 VELOCIDADES",
  "UNICO DUEÑO, SERVICIOS DE AGENCIA, TIENE CARPLAY Y A/C",
  "LO VENDO PORQUE COMPRE UNA CAMIONETA",
].join("\n");

test("texto en mayúsculas: historia en texto normal con marcas y siglas bien escritas; versión de la primera frase", () => {
  const r = leer(MAYUSCULAS);
  assert.equal(r.historia, [
    "Vendo VW Golf GTI 2017, muy cuidado",
    "85,000 km, estandar 6 velocidades",
    "Unico dueño, servicios de agencia, tiene carplay y A/C",
    "Lo vendo porque compre una camioneta",
  ].join("\n"));
  assert.deepEqual([r.campos.marca?.v, r.campos.modelo?.v, r.campos.version?.v, r.campos.velocidades?.v], ["Volkswagen", "Golf", "GTI", 6]);
  assert.ok(marcas().includes("Volkswagen") && modelos("Volkswagen").includes("Golf"));
});

test("precio en millones: $1M, 1.2 millones y 2 mdp", () => {
  assert.equal(leer("Vendo Porsche 911 1998, $1M a tratar").campos.precio?.v, 1000000);
  assert.equal(leer("Vendo Porsche 911 1998 en 1.2 millones").campos.precio?.v, 1200000);
  assert.equal(leer("Vendo Porsche 911 1998, 2 mdp").campos.precio?.v, 2000000);
});

test("los km de un servicio no se toman como kilometraje del auto", () => {
  const r = leer("Vendo Mazda 3 2018 con 60 mil km. Cambio de clutch a los 45 mil km en mayo 2024.");
  assert.equal(r.campos.km?.v, 60000);
  assert.deepEqual([r.servicios[0]?.fecha, r.servicios[0]?.odometro], ["2024-05-01", 45000]);
});
