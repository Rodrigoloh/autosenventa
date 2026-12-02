/** `note`: aclaración corta, como la fuente del dato. */
export type TimelineEvent = { id: string; year: number; mileageKm: number | null; text: string; note?: string };
export type TimelineItem =
  | ({ kind: "event" } & TimelineEvent)
  | { kind: "gap"; from: number; to: number };

/**
 * Ordena por año y agrega un hueco si hay años completos sin eventos entre dos registros.
 * No estima kilometrajes ni supone qué pasó antes del primer evento o después del último.
 */
export function buildTimeline(events: readonly TimelineEvent[]): TimelineItem[] {
  const items: TimelineItem[] = [];
  let previousYear: number | null = null;
  for (const event of [...events].sort((a, b) => a.year - b.year)) {
    if (previousYear !== null && event.year - previousYear > 1) {
      items.push({ kind: "gap", from: previousYear + 1, to: event.year - 1 });
    }
    items.push({ kind: "event", ...event });
    previousYear = event.year;
  }
  return items;
}
