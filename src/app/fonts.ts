import localFont from "next/font/local";

// Archivos en el repo para que el build no dependa de la red. Licencias OFL en src/fonts.
export const sourceSans = localFont({
  src: "../fonts/source-sans-3-latin-variable.woff2",
  weight: "400 700",
  display: "swap",
  variable: "--font-source-sans",
});

export const archivo = localFont({
  src: "../fonts/archivo-latin-variable.woff2",
  weight: "400 800",
  display: "swap",
  variable: "--font-archivo",
  declarations: [{ prop: "font-stretch", value: "100% 125%" }],
  // Las páginas actuales todavía no la usan. Activar la precarga al migrar la primera (Fase 2B).
  preload: false,
});
