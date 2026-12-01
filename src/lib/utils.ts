import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Sin esto, tailwind-merge confunde tamaños como text-nota con colores y elimina clases.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "meta", "dato", "nota", "cuerpo", "guia", "nombre", "precio", "modelo", "portada",
        "titulo-xs", "titulo-s", "titulo-m", "titulo-l", "titulo-xl",
      ],
      radius: ["foto", "panel"],
      shadow: ["flotante"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
