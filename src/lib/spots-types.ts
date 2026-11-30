export type SpotCategory = "museum" | "track" | "venue" | "shop" | "other";
export type SpotStatus = "draft" | "submitted" | "in_review" | "changes_requested" | "approved" | "rejected";
export type SpotReportReason = "privacy" | "incorrect" | "spam" | "rights" | "other";
export type SpotContent = {
  title: string; description: string; category: SpotCategory; city: string; region: string;
  address?: string | null; latitude?: number | null; longitude?: number | null;
};
export type PublicSpot = {
  id: string; slug: string; title: string; description: string; category: SpotCategory;
  city: string; region: string; address: string | null; latitude: number | null; longitude: number | null;
  author_username: string | null; favorite_count: number; viewer_favorited: boolean; can_report: boolean;
  media: { id: string; altText: string; sortOrder: number; signedUrl: string | null }[];
};
export type SpotCommand =
  | { operation: "create"; payload: SpotContent & { slug: string } }
  | { operation: "edit"; spotId: string; payload: SpotContent }
  | { operation: "submit" | "claim"; spotId: string }
  | { operation: "approve" | "request_changes" | "reject"; spotId: string; payload: { revisionId: string; note?: string } }
  | { operation: "hide" | "restore"; spotId: string; payload: { note: string } }
  | { operation: "detach_media"; spotId: string; payload: { mediaId: string } }
  | { operation: "favorite"; spotId: string; payload: { active: boolean } }
  | { operation: "report"; spotId: string; payload: { reason: SpotReportReason; details?: string } }
  | { operation: "resolve_report"; spotId: string; payload: { reportId: string; resolution: "dismissed" | "actioned"; note: string } };
export type SpotWriteResult =
  | { spotId: string; viewerFavorited: boolean }
  | { spotId: string; reportId: string; status: "pending" }
  | { spotId: string; revisionId: string | null; revisionStatus: SpotStatus | null; hidden: boolean; publishedRevisionId: string | null; reportId: string | null };
export const spotErrors = [
  "SPOT_AUTH_REQUIRED", "SPOT_FORBIDDEN", "SPOT_NOT_FOUND", "SPOT_INVALID_STATE", "SPOT_INVALID_INPUT",
  "SPOT_CONFLICT", "SPOT_NOTE_REQUIRED", "SPOT_INVALID_MEDIA",
  "SPOT_MEDIA_FILE_REQUIRED", "SPOT_MEDIA_TOO_LARGE", "SPOT_MEDIA_UNSUPPORTED_TYPE",
  "SPOT_MEDIA_DIMENSIONS", "SPOT_MEDIA_INVALID_IMAGE",
] as const;
export type SpotError = typeof spotErrors[number] | "SPOT_UNAVAILABLE";
export type SpotResult<T> = { ok: true; data: T } | { ok: false; error: SpotError };
export type SpotQuery = { slug?: string; city?: string; category?: SpotCategory; search?: string; limit?: number; offset?: number };

export type SpotRevision = {
  id: string; spot_id: string; status: SpotStatus; reviewer_id: string | null;
  title: string; description: string; category: SpotCategory; city: string; region: string;
  address: string | null; latitude: number | null; longitude: number | null; updated_at: string;
  spot_media: { id: string; storage_path: string; alt_text: string; sort_order: number }[];
};
export type PrivateSpot = {
  id: string; slug: string; hidden: boolean; created_at: string; published_revision_id: string | null;
  spot_revisions: SpotRevision[];
};
export type SpotReport = {
  id: string; spot_id: string; reason: SpotReportReason; details: string | null;
  status: "pending" | "dismissed" | "actioned"; created_at: string;
};
export type SpotAuditEvent = {
  id: number; spot_id: string; revision_id: string | null; report_id: string | null; actor_id: string;
  event: string; note: string | null; created_at: string;
};
