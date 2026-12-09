import { cn } from "@/lib/utils";

/**
 * «Tu ficha está al N %» con un anillo. En la cabecera (`sm`) el texto se acorta en pantallas angostas,
 * pero el lector de pantalla siempre recibe la frase completa.
 */
export function ScoreRing({ score, size = "sm", className }: { score: number; size?: "sm" | "lg"; className?: string }) {
  const radius = size === "sm" ? 9 : 26;
  const stroke = size === "sm" ? 2.5 : 4;
  const box = (radius + stroke) * 2;
  const length = 2 * Math.PI * radius;
  const ring = (
    <svg width={box} height={box} viewBox={`0 0 ${box} ${box}`} aria-hidden="true" className="-rotate-90 shrink-0">
      <circle cx={box / 2} cy={box / 2} r={radius} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-hueso/12" />
      <circle cx={box / 2} cy={box / 2} r={radius} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={length} strokeDashoffset={length * (1 - score / 100)}
        className={cn("transition-[stroke-dashoffset] duration-500 motion-reduce:transition-none", score >= 90 ? "text-exito" : "text-acento")} />
    </svg>
  );
  if (size === "lg") {
    return (
      <div className={cn("flex items-center gap-4", className)}>
        <div className="relative grid place-items-center">
          {ring}
          <span className="etiqueta absolute text-nota text-hueso">{score}</span>
        </div>
        <p className="text-guia text-hueso">Tu ficha está al <span className="tabular-nums">{score} %</span></p>
      </div>
    );
  }
  return (
    <p className={cn("flex min-h-12 items-center gap-2 text-nota text-hueso", className)} data-puntaje={score}>
      {ring}
      <span className="sr-only">Tu ficha está al {score} %</span>
      <span aria-hidden="true"><span className="max-[359px]:hidden">Tu ficha está al </span><span className="tabular-nums">{score} %</span></span>
    </p>
  );
}

/** Distintivo «Ficha completa» (punto + DM Mono, estilo `badge`). Solo con puntaje de 90 o más. */
export function CompleteBadge({ className }: { className?: string }) {
  return <span className={cn("badge [--punto:var(--color-exito)]", className)}>Ficha completa</span>;
}
