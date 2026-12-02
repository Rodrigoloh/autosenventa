import { cn } from "@/lib/utils";

// Trazos de docs/design/logo (P6). Dibujados a trazo: no dependen de ninguna fuente.
// `currentColor` toma el color del texto; en el sitio, hueso sobre noche.

const plate = (
  <>
    <rect x="2" y="2" width="116" height="116" rx="8" strokeWidth={3} />
    <circle cx="11" cy="11" r="2.5" fill="currentColor" stroke="none" opacity={0.55} />
    <circle cx="109" cy="109" r="2.5" fill="currentColor" stroke="none" opacity={0.55} />
    <g strokeWidth={5} strokeLinejoin="miter" strokeLinecap="square">
      <path d="M24 20H38C49 20 54 27 54 38C54 49 49 56 38 56H24Z" />
      <path d="M66 56V20H82C90 20 94 24 94 30C94 36 90 40 82 40H66M81 40L94 56" />
      <path d="M24 64L39 100L54 64" />
      <path d="M66 100V64L94 100V64" />
    </g>
  </>
);

const wordmark = (
  <g strokeWidth={4} strokeLinejoin="miter" strokeLinecap="square">
    <path d="M2 2H16C27 2 32 9 32 20C32 31 27 38 16 38H2Z" />
    <path d="M52 38V2H68C76 2 80 6 80 12C80 18 76 22 68 22H52M67 22L80 38" />
    <path d="M100 2L115 38L130 2" />
    <path d="M150 38V2L178 38V2" />
  </g>
);

const svgProps = { fill: "none", stroke: "currentColor", "aria-hidden": true, focusable: false } as const;

/** Placa cuadrada con remaches. Tamaño mínimo: 24 px. */
export function DrvnIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 120 120" {...svgProps} className={cn("block aspect-square h-10 w-auto", className)}>{plate}</svg>;
}

/** «DRVN» en línea. Tamaño mínimo: 12 px de alto. */
export function DrvnWordmark({ className }: { className?: string }) {
  return <svg viewBox="0 0 196 40" {...svgProps} className={cn("block aspect-[196/40] h-4 w-auto", className)}>{wordmark}</svg>;
}

/** Placa y logotipo. Tamaño mínimo: 32 px de alto. */
export function DrvnLockup({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 330 120" {...svgProps} className={cn("block aspect-[330/120] h-10 w-auto", className)}>
      {plate}
      <g transform="translate(150 40)">{wordmark}</g>
    </svg>
  );
}

/**
 * Logo del sitio: solo la placa en móvil y la placa con el logotipo desde `lg`.
 * El nombre accesible es «DRVN»; los SVG internos están ocultos.
 */
export function DrvnLogo({ className }: { className?: string }) {
  return (
    <span role="img" aria-label="DRVN" className={cn("inline-flex items-center text-hueso", className)}>
      <DrvnIcon className="lg:hidden" />
      <DrvnLockup className="hidden lg:block" />
    </span>
  );
}
