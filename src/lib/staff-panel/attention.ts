import type { AttentionItem } from "./contract";

export const ATTENTION_HOURS = 48;

/** Pendientes con más de 48 h, el más antiguo primero. */
export function needsAttention(items: AttentionItem[], now: Date = new Date()) {
  const limit = now.getTime() - ATTENTION_HOURS * 3600e3;
  return items.filter((item) => item.since !== null && Date.parse(item.since) <= limit)
    .sort((a, b) => Date.parse(a.since ?? "") - Date.parse(b.since ?? ""));
}

/** «3 d 4 h» o «52 h»: cuánto lleva esperando. */
export function waitingLabel(since: string, now: Date = new Date()) {
  const hours = Math.max(0, Math.floor((now.getTime() - Date.parse(since)) / 3600e3));
  if (hours < 72) return `${hours} h`;
  const days = Math.floor(hours / 24), rest = hours % 24;
  return rest ? `${days} d ${rest} h` : `${days} d`;
}
