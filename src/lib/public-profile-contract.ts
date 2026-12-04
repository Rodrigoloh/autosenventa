export const PROFILE_IMAGE_WIDTHS = {
  avatar: [96, 192, 400],
  cover: [1200, 2400],
} as const;

export const PROFILE_IMAGE_MAX_BYTES = 4 * 1024 * 1024;
export const PROFILE_BIO_MAX = 280;

export type ProfileImageKind = keyof typeof PROFILE_IMAGE_WIDTHS;
export type ProfileModerationField = ProfileImageKind | "bio";
export type ProfileImageVariants<Width extends number> = Record<Width, string>;

export type PublicProfile = {
  username: string;
  displayName: string | null;
  avatar: ProfileImageVariants<96 | 192 | 400> | null;
  cover: ProfileImageVariants<1200 | 2400> | null;
  bio: string | null;
  city: { id: string; label: string } | null;
  instagram: string | null;
  memberSince: string;
  badges: "founder"[];
  counts: { published: number; sold: number | null };
};

export type ProfileFields = { bio: string; cityId: string | null; instagram: string };
export type OwnProfile = ProfileFields & {
  hasAvatar: boolean;
  hasCover: boolean;
  hidden: ProfileModerationField[];
};
export type ProfileActionError =
  | "AUTH_REQUIRED" | "FORBIDDEN" | "INVALID" | "NOT_FOUND" | "TOO_LARGE"
  | "IMAGE_TOO_SMALL" | "RATE_LIMITED" | "CONFLICT" | "UNKNOWN";
export type ProfileActionResult = { ok: true } | { ok: false; error: ProfileActionError };

export function normalizeProfileInstagram(input: string): string | null {
  const value = input.trim().replace(/^https?:\/\/(?:www\.)?instagram\.com\/([^/?#]+)\/?$/i, "$1")
    .replace(/^@/, "").toLowerCase();
  return /^(?!.*\.\.)(?!.*\.$)[a-z0-9_][a-z0-9._]{0,29}$/.test(value) ? value : null;
}
