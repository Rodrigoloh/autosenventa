import type { PublicListingSummary } from "@/lib/public-marketplace";

/**
 * Contrato de Guardados (BR-16), igual a las acciones de Codex en @/app/saved-actions
 * (rama backend/br-16 @ 800f58b). Aquí solo viven los tipos y un adaptador simulado;
 * la conexión real llega en A4, cuando esa rama esté integrada.
 */

export type SetSavedError = "AUTH_REQUIRED" | "NOT_FOUND" | "RATE_LIMITED" | "UNKNOWN";
export type SetSavedResult = { ok: true; saved: boolean } | { ok: false; error: SetSavedError };

export type SavedListing = PublicListingSummary & { savedAt: string; isSaved: true };
export type ListSavedResult =
  | { ok: true; items: SavedListing[]; nextCursor: string | null; hiddenCount: number }
  | { ok: false; error: "AUTH_REQUIRED" | "UNKNOWN" };

export type SavedAdapter = {
  /** Idempotente. Tope de 40 cambios por usuario por minuto (RATE_LIMITED). */
  setSaved(listingId: string, saved: boolean): Promise<SetSavedResult>;
  /** Máximo SAVED_STATE_BATCH IDs por llamada. Anónimo: todo false. */
  getSavedState(listingIds: string[]): Promise<Record<string, boolean>>;
  /** 20 por defecto. hiddenCount cuenta todos los guardados no disponibles, no solo los de la página. */
  listSaved(options?: { cursor?: string; limit?: number }): Promise<ListSavedResult>;
};

export const SAVED_STATE_BATCH = 100;
export const SAVED_PAGE_SIZE = 20;

/** Pide el estado en lotes de 100 y los une. */
export async function getSavedStateInBatches(adapter: Pick<SavedAdapter, "getSavedState">, listingIds: string[]) {
  const unique = [...new Set(listingIds)];
  const batches = Array.from({ length: Math.ceil(unique.length / SAVED_STATE_BATCH) }, (_, i) =>
    unique.slice(i * SAVED_STATE_BATCH, (i + 1) * SAVED_STATE_BATCH));
  const results = await Promise.all(batches.map((batch) => adapter.getSavedState(batch)));
  return Object.assign({}, ...results) as Record<string, boolean>;
}

/** RATE_LIMITED es un aviso discreto, nunca un error rojo. */
export function savedErrorTone(error: SetSavedError) {
  return error === "RATE_LIMITED" ? "aviso" : error === "AUTH_REQUIRED" ? "ingreso" : "error";
}

/**
 * Adaptador simulado para /dev/ui y pruebas. Conserva el estado en memoria, aplica el tope
 * de 40 cambios por minuto y pagina con un cursor opaco.
 */
export function createMockSavedAdapter(options: {
  signedIn?: boolean;
  listings?: PublicListingSummary[];
  hiddenCount?: number;
  now?: () => number;
} = {}): SavedAdapter {
  const { signedIn = true, listings = [], hiddenCount = 0, now = Date.now } = options;
  const known = new Map(listings.map((listing) => [listing.id, listing]));
  const saved = new Map<string, string>();
  const changes: number[] = [];

  return {
    async setSaved(listingId, value) {
      if (!signedIn) return { ok: false, error: "AUTH_REQUIRED" };
      if (!known.has(listingId)) return { ok: false, error: "NOT_FOUND" };
      const t = now();
      while (changes.length && t - changes[0] >= 60_000) changes.shift();
      if (changes.length >= 40) return { ok: false, error: "RATE_LIMITED" };
      changes.push(t);
      if (value && !saved.has(listingId)) saved.set(listingId, new Date(t).toISOString());
      if (!value) saved.delete(listingId);
      return { ok: true, saved: value };
    },
    async getSavedState(listingIds) {
      if (listingIds.length > SAVED_STATE_BATCH) throw new Error(`Máximo ${SAVED_STATE_BATCH} IDs por llamada`);
      return Object.fromEntries(listingIds.map((id) => [id, signedIn && saved.has(id)]));
    },
    async listSaved({ cursor, limit = SAVED_PAGE_SIZE } = {}) {
      if (!signedIn) return { ok: false, error: "AUTH_REQUIRED" };
      const all = [...saved].sort((a, b) => b[1].localeCompare(a[1]) || b[0].localeCompare(a[0]));
      const start = cursor ? Number(cursor) : 0;
      const page = all.slice(start, start + limit);
      return {
        ok: true,
        items: page.map(([id, savedAt]) => ({ ...known.get(id)!, savedAt, isSaved: true as const })),
        nextCursor: start + limit < all.length ? String(start + limit) : null,
        hiddenCount,
      };
    },
  };
}
