export type { AppRole } from "@/lib/constants";
import type { AppRole } from "@/lib/constants";

export type StaffOperationError =
  | "AUTH_REQUIRED" | "FORBIDDEN" | "INVALID" | "NOT_FOUND" | "LAST_ADMIN" | "UNKNOWN";
export type StaffOperationResult<T> = { ok: true; data: T } | { ok: false; code: StaffOperationError };

export type StaffQueueCounts = {
  pending: number;
  inReview: number;
  mine: number;
  changesRequested: number;
  paused: number;
};
export type StaffDashboard = {
  queue: StaffQueueCounts;
  pendingSellerApplications: number;
  reportedComments: number;
  activePublished: number;
  newPublishedThisWeek: number;
  newUsersLast7Days: number;
  weeklyQuota: { used: number; total: number; enabled: boolean; startsAt: string; endsAt: string };
  oldestPending: { listingId: string; title: string; ownerUsername: string | null; submittedAt: string }[];
  recentStaffActions: StaffActivity[];
};

type StaffActivityBase = { id: string; at: string; actorUsername: string | null; listingId: string; listingTitle: string | null };
export type StaffActivity =
  | (StaffActivityBase & { kind: "listingStatus"; commentId: null; previousStatus: string; action: string })
  | (StaffActivityBase & {
    kind: "commentModeration";
    commentId: string;
    previousStatus: null;
    action: "hidden" | "restored" | "report_reviewed" | "report_dismissed" | "report_actioned";
  });

export type UserWithRole = {
  id: string;
  username: string | null;
  displayName: string | null;
  role: AppRole;
  createdAt: string;
  listings: number;
};
export type UsersWithRolesPage = { items: UserWithRole[]; nextOffset: number | null };

export type SellerProgramSettings = {
  enabled: boolean;
  weeklyLimit: number;
  activeListingLimit: number;
  invitesPerSeller: number;
};

export type SellerInviteStats = { issued: number; redeemed: number; expired: number };

export type ProfileModerationState = "all" | "visible" | "hidden";
export type ProfileModerationItem = {
  username: string;
  displayName: string | null;
  field: "avatar" | "cover" | "bio";
  excerpt: string | null;
  hidden: boolean;
  reason: string | null;
  moderatedAt: string | null;
  imageUrl: string | null;
};
export type ProfileModerationPage = { items: ProfileModerationItem[]; nextOffset: number | null };
