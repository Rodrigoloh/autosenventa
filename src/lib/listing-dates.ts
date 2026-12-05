const DAY = 86_400_000;
const zone = "America/Mexico_City";

/** Día calendario en la Ciudad de México, para que «hoy» no cambie a medianoche UTC. */
function dayNumber(date: Date) {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" })
    .format(date).split("-").map(Number);
  return Date.UTC(y, m - 1, d) / DAY;
}

/** Tarjetas: «Hoy», «Ayer», «Hace N días» hasta 30 días; después la fecha corta («3 mar 2026»). */
export function relativeListingDate(iso: string | null, now = new Date()) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const days = Math.max(0, dayNumber(now) - dayNumber(date));
  if (days === 0) return "Hoy";
  if (days === 1) return "Ayer";
  if (days <= 30) return `Hace ${days} días`;
  return new Intl.DateTimeFormat("es-MX", { timeZone: zone, day: "numeric", month: "short", year: "numeric" })
    .format(date).replace(".", "");
}

/** Detalle: «Publicado el 3 de marzo de 2026». Solo agrega «Actualizado el…» si cambió otro día. */
export function detailListingDates(publishedAt: string | null, updatedAt: string | null) {
  const long = (iso: string) => new Intl.DateTimeFormat("es-MX", { timeZone: zone, day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
  const valid = (iso: string | null): iso is string => Boolean(iso) && !Number.isNaN(new Date(iso!).getTime());
  const lines: string[] = [];
  if (valid(publishedAt)) lines.push(`Publicado el ${long(publishedAt)}`);
  if (valid(updatedAt) && (!valid(publishedAt) || dayNumber(new Date(updatedAt)) > dayNumber(new Date(publishedAt)))) lines.push(`Actualizado el ${long(updatedAt)}`);
  return lines;
}
