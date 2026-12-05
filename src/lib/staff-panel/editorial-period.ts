/** Ciudad de México no tiene horario de verano desde 2022: UTC−6 todo el año. */
const OFFSET = "-06:00";

/** `2026-12-07T00:00` (datetime-local) → ISO con zona. */
export function toIsoMx(local: string) {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local) ? `${local}:00${OFFSET}` : null;
}

/** ISO → `2026-12-07T00:00` en hora de Ciudad de México. */
export function toLocalMx(iso: string) {
  return new Date(Date.parse(iso) - 6 * 3600e3).toISOString().slice(0, 16);
}

/** Próximo lunes 00:00 en Ciudad de México y el lunes siguiente. */
export function nextWeekMx(now: Date = new Date()) {
  const mx = new Date(now.getTime() - 6 * 3600e3);
  const days = ((8 - mx.getUTCDay()) % 7) || 7;
  const start = new Date(Date.UTC(mx.getUTCFullYear(), mx.getUTCMonth(), mx.getUTCDate() + days));
  const end = new Date(start.getTime() + 7 * 86400e3);
  return { startsAt: start.toISOString().slice(0, 16), endsAt: end.toISOString().slice(0, 16) };
}
