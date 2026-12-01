import localFont from "next/font/local";

// Archivos en el repo para que el build no dependa de la red. Licencias OFL en src/fonts.
export const interTight = localFont({
  src: "../fonts/inter-tight-latin-variable.woff2",
  weight: "300 600",
  display: "swap",
  variable: "--font-inter-tight",
});

// Las páginas actuales no usan la serif, y la mono muy poco.
// Revisar la precarga al migrar el detalle (Fase 2B).
export const instrumentSerif = localFont({
  src: "../fonts/instrument-serif-italic-latin.woff2",
  weight: "400",
  style: "italic",
  display: "swap",
  variable: "--font-instrument-serif",
  adjustFontFallback: "Times New Roman",
  preload: false,
});

export const dmMono = localFont({
  src: [
    { path: "../fonts/dm-mono-400-latin.woff2", weight: "400" },
    { path: "../fonts/dm-mono-500-latin.woff2", weight: "500" },
  ],
  display: "swap",
  variable: "--font-dm-mono",
  fallback: ["ui-monospace", "Consolas", "monospace"],
  adjustFontFallback: false,
  preload: false,
});
