import type { PublicListingSummary } from "@/lib/public-marketplace";

/**
 * Perfil público enriquecido (BR-25, propuesto). Mientras no exista, `loadPublicProfile` arma el perfil con
 * lo que ya devuelve la base (usuario, nombre, fecha de alta y anuncios) y deja en null lo de BR-25.
 * Con DRVN_MOCK_PROFILE=1 (solo local, para capturas) llena esos campos con datos ficticios.
 */
export type ImageVariants<Size extends number> = { [K in Size]: string };

export type ProfileBadge = "founder";

export type PublicProfile = {
  username: string;
  displayName: string | null;
  /** Cuadrado: 96, 192 y 400 px. */
  avatar: ImageVariants<96 | 192 | 400> | null;
  /** 3:1: 1200 y 2400 px de ancho. */
  cover: ImageVariants<1200 | 2400> | null;
  bio: string | null;
  /** Municipio de BR-23. */
  city: { id: string; label: string } | null;
  instagram: string | null;
  memberSince: string;
  badges: ProfileBadge[];
  counts: { published: number; sold: number | null };
};

export const BIO_MAX = 280;
export const BADGE_LABELS: Record<ProfileBadge, string> = { founder: "Vendedor fundador" };

/** Usuario de Instagram: acepta «@usuario» o la URL del perfil; devuelve solo el usuario o null si no es válido. */
export function normalizeInstagram(input: string): string | null {
  const value = input.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/\/.*$/, "").replace(/\?.*$/, "");
  if (!value) return null;
  return /^(?!.*\.\.)(?!\.)(?!.*\.$)[A-Za-z0-9._]{1,30}$/.test(value) ? value.toLowerCase() : null;
}

export function initials(profile: Pick<PublicProfile, "displayName" | "username">) {
  const source = profile.displayName?.trim() || profile.username;
  const words = source.split(/[\s._-]+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : source.slice(0, 2)).toUpperCase();
}

export function memberSinceLabel(iso: string) {
  return new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric" }).format(new Date(iso));
}

/** Respaldo de portada: la foto principal del anuncio más reciente. */
export function coverFallback(listings: PublicListingSummary[]) {
  const newest = [...listings].sort((a, b) => new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime())[0];
  return newest?.photos.find((photo) => photo.url)?.url ?? null;
}

type BaseProfile = { username: string; display_name: string | null; joined_at: string };

export function toPublicProfile(base: BaseProfile, published: number, mock = false): PublicProfile {
  const profile: PublicProfile = {
    username: base.username, displayName: base.display_name, avatar: null, cover: null, bio: null, city: null,
    instagram: null, memberSince: base.joined_at, badges: [], counts: { published, sold: null },
  };
  if (!mock) return profile;
  return {
    ...profile,
    displayName: profile.displayName ?? "Cuenta de prueba",
    bio: "Perfil ficticio para revisar el diseño. Autos japoneses de los noventa y un alemán que nunca termino de restaurar.",
    city: { id: "mock", label: "Guadalajara, Jalisco" },
    instagram: "drvn.prueba",
    badges: ["founder"],
    counts: { published, sold: 2 },
  };
}

/** Acciones del dueño (BR-25). La interfaz es la del contrato propuesto; hoy solo existe la versión simulada. */
export type ProfileImageKind = "avatar" | "cover";
export type ProfileActionError = "AUTH_REQUIRED" | "FORBIDDEN" | "INVALID" | "NOT_FOUND" | "TOO_LARGE" | "IMAGE_TOO_SMALL" | "RATE_LIMITED" | "CONFLICT" | "UNKNOWN";
export type ProfileActionResult = { ok: true } | { ok: false; error: ProfileActionError };
export type ProfileFields = { bio: string; cityId: string | null; instagram: string };

export type ProfileOwnerAdapter = {
  uploadImage(kind: ProfileImageKind, file: Blob): Promise<ProfileActionResult>;
  removeImage(kind: ProfileImageKind): Promise<ProfileActionResult>;
  updateFields(fields: ProfileFields): Promise<ProfileActionResult>;
};

export function validateProfileFields(fields: ProfileFields): Partial<Record<keyof ProfileFields, string>> {
  const errors: Partial<Record<keyof ProfileFields, string>> = {};
  if (fields.bio.trim().length > BIO_MAX) errors.bio = `Máximo ${BIO_MAX} caracteres.`;
  if (fields.instagram.trim() && !normalizeInstagram(fields.instagram)) errors.instagram = "Escribe solo tu usuario de Instagram, sin espacios.";
  return errors;
}

/** Límite del Blob final (avatar y portada), igual que PROFILE_IMAGE_MAX_BYTES en @/lib/public-profile-contract (integration/b24-25). */
export const PROFILE_IMAGE_MAX_BYTES = 4 * 1024 * 1024;

/** Se valida el Blob ya recortado, que es lo que se sube; el archivo original puede pesar más. */
export function checkProfileImage(blob: Blob): ProfileActionError | null {
  return blob.size > PROFILE_IMAGE_MAX_BYTES ? "TOO_LARGE" : null;
}

/** Simulado: valida igual que el contrato y responde después de un momento. No guarda nada. */
export const mockProfileOwner: ProfileOwnerAdapter = {
  async uploadImage(_kind, file) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    const error = checkProfileImage(file);
    return error ? { ok: false, error } : { ok: true };
  },
  async removeImage() { await new Promise((resolve) => setTimeout(resolve, 300)); return { ok: true }; },
  async updateFields(fields) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return Object.keys(validateProfileFields(fields)).length ? { ok: false, error: "INVALID" } : { ok: true };
  },
};
