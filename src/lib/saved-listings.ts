import type { PublicListingSummary } from "@/lib/public-marketplace";

export type SetSavedError = "AUTH_REQUIRED" | "NOT_FOUND" | "RATE_LIMITED" | "UNKNOWN";
export type SetSavedResult = { ok: true; saved: boolean } | { ok: false; error: SetSavedError };

export type SavedCursor = { savedAt: string; listingId: string };
export type ListSavedInput = { cursor?: SavedCursor; limit?: number };
export type ListSavedResult =
  | {
      ok: true;
      items: Array<PublicListingSummary & { savedAt: string; isSaved: true }>;
      nextCursor: SavedCursor | null;
      hiddenCount: number;
    }
  | { ok: false; error: "AUTH_REQUIRED" | "UNKNOWN" };
