import type { PublicListingSummary } from "@/lib/public-marketplace";

export type EditorialPeriod = { startsAt: string; endsAt: string };
export type EditorialSource = "manual" | "automatic";
export type HeroCard = {
  id: string; folio: string; title: string; priceMxn: number | null; city: string | null;
  cover: { url: string; width: number; height: number };
  labelType: "weekly" | "featured" | "fill";
};
export type EditorialPick = { listing: PublicListingSummary; source: EditorialSource };
export type WeeklyPick = EditorialPick & EditorialPeriod & { quote: string | null };
export type HomeEditorialSelection = {
  hero?: HeroCard[];
  weekly: WeeklyPick | null;
  premium: EditorialPick[];
  featured: EditorialPick[];
  nextRefreshAt: string;
};
export type EditorialAdminCommand =
  | { type: "scheduleWeekly"; listingId: string; period: EditorialPeriod; quote: string | null }
  | { type: "schedulePremium"; listingIds: string[]; period: EditorialPeriod }
  | { type: "cancel"; scheduleId: string };
export type EditorialSchedule = EditorialPeriod & {
  id: string;
  kind: "weekly" | "premium";
  listingIds: string[];
  quote: string | null;
  actorId: string;
  changedAt: string;
  cancelledAt: string | null;
};
export type EditorialAudit = {
  revision: number;
  operation: "schedule" | "cancel";
  scheduleId: string;
  actorId: string;
  changedAt: string;
};
export type EditorialAdminState = {
  canEdit?: boolean;
  revision: number;
  selection: HomeEditorialSelection;
  schedules: EditorialSchedule[];
  audit: EditorialAudit[];
};
export type EditorialError =
  | "AUTH_REQUIRED" | "FORBIDDEN" | "INVALID" | "NOT_ELIGIBLE" | "NOT_FOUND"
  | "SCHEDULE_OVERLAP" | "CONFLICT" | "UNKNOWN";
export type EditorialResult<T> = { ok: true; data: T } | { ok: false; code: EditorialError };
