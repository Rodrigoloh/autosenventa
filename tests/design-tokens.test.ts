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
  ...["tinta", "grafito", "senal", "senal-fuerte", "bitacora", "detalle", "exito", "aviso", "peligro"]
    .flatMap((color) => [[color, "fondo"], [color, "superficie"]]),
  ...["bitacora", "detalle", "exito", "aviso", "peligro"].map((color) => [color, `${color}-suave`]),
  ...["bitacora", "detalle", "exito", "aviso", "peligro"].map((color) => ["tinta", `${color}-suave`]),
  ["superficie", "tinta"], ["superficie", "tinta-elevada"],
  ["niebla", "tinta"], ["niebla", "tinta-elevada"],
];

test("los tokens de texto cumplen contraste AA (4.5:1)", () => {
  for (const [text, background] of textPairs) {
    const ratio = contrast(text, background);
    assert.ok(ratio >= 4.5, `${text} sobre ${background}: ${ratio.toFixed(2)}:1`);
  }
});

test("los bordes de controles y el foco cumplen 3:1", () => {
  for (const [color, background] of [["borde", "fondo"], ["borde", "superficie"], ["foco", "fondo"], ["foco", "superficie"]]) {
    const ratio = contrast(color, background);
    assert.ok(ratio >= 3, `${color} sobre ${background}: ${ratio.toFixed(2)}:1`);
  }
});

test("cn conserva a la vez el tamaño y el color de los tokens", () => {
  assert.equal(cn("text-nota text-grafito", "text-tinta"), "text-nota text-tinta");
  assert.equal(cn("text-nota text-grafito", "text-cuerpo"), "text-grafito text-cuerpo");
});
