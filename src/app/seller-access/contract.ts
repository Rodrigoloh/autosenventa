export type SellerApplicationStatus = "pending" | "approved" | "rejected";
export type SellerAccessSource = "staff" | "invite" | "legacy";
export type SellerError =
  | "AUTH_REQUIRED" | "EMAIL_UNCONFIRMED" | "FORBIDDEN" | "INVALID" | "INVALID_PHOTO"
  | "NOT_FOUND" | "PENDING" | "CONFLICT" | "ALREADY_APPROVED"
  | "INVALID_INVITE" | "EXPIRED_INVITE" | "RATE_LIMITED" | "UNKNOWN";
export type SellerResult<T> = { ok: true; data: T } | { ok: false; code: SellerError; retryAfterSeconds?: number };

export type SellerAccess = {
  programEnabled: boolean;
  canCreateListing: boolean;
  source: SellerAccessSource | null;
  isFoundingSeller: boolean;
  inviteAllowance: number;
  activeLimit: number;
  activeCount: number;
  application: {
    id: string;
    status: SellerApplicationStatus;
    submittedAt: string;
    reviewedAt: string | null;
    reason: string | null;
  } | null;
};

export type SellerDecision = { id: string; status: SellerApplicationStatus };
export type SellerInvite = { id: string; issuedAt: string; expiresAt: string; redeemedAt: string | null; code: string | null };
export type WeeklyQueueEntry = { listingId: string; queuedAt: string; opensAt: string };
export type IssuedSellerInvite = { id: string; code: string; expiresAt: string };
export type SellerApplication = {
  id: string;
  username: string | null;
  brand: string;
  model: string;
  year: number;
  city: string;
  description: string;
  status: SellerApplicationStatus;
  photoUrl: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  reason: string | null;
};
export type SellerApplicationPage = { items: SellerApplication[]; nextOffset: number | null };
