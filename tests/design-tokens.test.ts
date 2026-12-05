import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { cn } from "../src/lib/utils";

const css = readFileSync("src/app/globals.css", "utf8");

function token(name: string) {
  const match = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6});`));
  assert.ok(match, `Falta el token ${name} en hexadecimal`);
  return match[1];
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [light, dark] = [luminance(token(a)), luminance(token(b))].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const textPairs = [
  ...["hueso", "arena", "acento", "exito", "aviso", "peligro"]
    .flatMap((color) => ["noche", "carbon", "grafito"].map((background) => [color, background])),
  ["tabaco", "noche"], ["tabaco", "carbon"],
  ...["exito", "aviso", "peligro"].flatMap((color) => [[color, `${color}-suave`], ["hueso", `${color}-suave`], ["arena", `${color}-suave`]]),
  // Texto oscuro sobre botones claros
  ["noche", "hueso"], ["noche", "acento"], ["noche", "peligro"],
  // Niveles del home móvil (V5)
  ...["hueso", "arena", "tabaco", "acento"].flatMap((color) => ["nivel-seleccion", "nivel-inventario", "tarjeta"].map((background) => [color, background])),
  ["noche", "acento"],
  // Páginas privadas (Cromo V5): texto, ayudas y errores sobre campos y tarjetas
  ...["hueso", "arena", "tabaco", "peligro", "acento"].flatMap((color) => ["campo", "tarjeta"].map((background) => [color, background])),
  ["peligro", "noche"], ["tabaco", "noche"],
];

test("los tokens de texto cumplen contraste AA (4.5:1)", () => {
  for (const [text, background] of textPairs) {
    const ratio = contrast(text, background);
    assert.ok(ratio >= 4.5, `${text} sobre ${background}: ${ratio.toFixed(2)}:1`);
  }
});

test("los bordes de controles y el foco cumplen 3:1", () => {
  for (const [color, background] of [["borde-control", "noche"], ["borde-control", "carbon"], ["hueso", "noche"], ["hueso", "carbon"]]) {
    const ratio = contrast(color, background);
    assert.ok(ratio >= 3, `${color} sobre ${background}: ${ratio.toFixed(2)}:1`);
  }
});

test("cn conserva a la vez el tamaño y el color de los tokens", () => {
  assert.equal(cn("text-nota text-arena", "text-hueso"), "text-nota text-hueso");
  assert.equal(cn("text-nota text-arena", "text-cuerpo"), "text-arena text-cuerpo");
});

test("el badge del hero mantiene AA sobre una foto blanca", () => {
  const alpha = Number(readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8").match(/background-color: rgb\(18 17 15 \/ ([\d.]+)\)/)![1]);
  const noche = token("noche").match(/\w\w/g)!.map((x) => parseInt(x, 16));
  const over = "#" + noche.map((c) => Math.round(alpha * c + (1 - alpha) * 255).toString(16).padStart(2, "0")).join("");
  const ratio = (luminance(token("hueso")) + 0.05) / (luminance(over) + 0.05);
  assert.ok(ratio >= 4.5, `hueso sobre badge (${alpha}) y blanco: ${ratio.toFixed(2)}:1`);
});
