/** Siluetas de línea para la guía de tomas. Trazo de 1.5 sobre una caja de 64 × 40. */
const paths: Record<string, string> = {
  frente: "M14 30v4h6v-4M44 30v4h6v-4M10 30h44v-9l-5-3-4-8H19l-4 8-5 3zM15 18h34M17 24h6M41 24h6M27 25h10",
  perfil: "M4 28h6m10 0h24m10 0h6V22l-9-3-9-7H25l-8 7-10 2-3 3zM25 12l-3 7h28M36 12v7M15 28a5 5 0 1 0 10 0a5 5 0 1 0-10 0M44 28a5 5 0 1 0 10 0a5 5 0 1 0-10 0",
  trasera: "M14 30v4h6v-4M44 30v4h6v-4M10 30h44v-9l-4-3-5-8H19l-5 8-4 3zM16 19h32M14 23h8M42 23h8M26 26h12",
  interior: "M14 34V16a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v10h8M36 34V16a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v10M14 26h14M36 26h14M18 34h6M40 34h6",
  tablero: "M6 26c4-10 14-14 26-14s22 4 26 14M32 32a9 9 0 1 0 0-18a9 9 0 1 0 0 18zM32 23v9M24 21l8 2 8-2M10 26h8M46 26h8",
  motor: "M12 16h28v4h6v-3h6v16h-6v-3h-6v4H22l-4-4h-6zM20 16v-4h12v4M8 22h4v6H8M26 12V8M18 24h16",
};

export const SHOTS = [
  ["frente", "Frente"],
  ["perfil", "Perfil"],
  ["trasera", "Trasera"],
  ["interior", "Interior"],
  ["tablero", "Tablero"],
  ["motor", "Motor"],
] as const;
export type ShotKey = (typeof SHOTS)[number][0];

export function ShotSilhouette({ shot, className }: { shot: ShotKey; className?: string }) {
  return (
    <svg viewBox="0 0 64 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={paths[shot]} />
    </svg>
  );
}
