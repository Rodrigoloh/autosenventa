import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { assertSafeImageDimensions, detectImageMime, MAX_PHOTO_PIXELS } from "@/lib/listing-photo-validation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  PROFILE_IMAGE_MAX_BYTES, PROFILE_IMAGE_WIDTHS, type ProfileActionResult, type ProfileImageKind,
} from "@/lib/public-profile-contract";

const bucket = "profile-images";

export function isProfileImageKind(kind: string): kind is ProfileImageKind {
  return Object.hasOwn(PROFILE_IMAGE_WIDTHS, kind);
}

function mediaPath(owner: string, kind: ProfileImageKind, version: string, width: number) {
  return `${owner}/${kind}/${version}/${width}.webp`;
}

async function renderVariants(kind: ProfileImageKind, file: Blob) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!detectImageMime(bytes)) return { error: "INVALID" } as const;
  try {
    const photo = sharp(bytes, { limitInputPixels: MAX_PHOTO_PIXELS, failOn: "warning" });
    const metadata = await photo.metadata();
    assertSafeImageDimensions(metadata.width, metadata.height);
    if ((metadata.pages ?? 1) !== 1) return { error: "INVALID" } as const;
    const widths = PROFILE_IMAGE_WIDTHS[kind];
    const ratio = kind === "cover" ? 3 : 1;
    const largest = widths[widths.length - 1];
    const source = metadata.autoOrient;
    if (source.width < largest || source.height < largest / ratio) return { error: "IMAGE_TOO_SMALL" } as const;
    const normalized = await photo.autoOrient().resize(largest, Math.floor(largest / ratio), { fit: "cover", position: "centre" })
      .webp({ quality: 85 }).toBuffer();
    const variants = await Promise.all(widths.map(async (width) => ({
      width,
      bytes: width === largest ? normalized : await sharp(normalized).resize(width, Math.floor(width / ratio)).webp({ quality: 83 }).toBuffer(),
    })));
    return { variants };
  } catch {
    return { error: "INVALID" } as const;
  }
}

async function removeVariantSet(owner: string, kind: ProfileImageKind, version: string) {
  const client = createAdminClient();
  await client.storage.from(bucket).remove(PROFILE_IMAGE_WIDTHS[kind].map((width) => mediaPath(owner, kind, version, width)));
}

export async function changeProfileImage(kind: ProfileImageKind, file: Blob | null): Promise<ProfileActionResult> {
  if (!isProfileImageKind(kind)) return { ok: false, error: "INVALID" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "AUTH_REQUIRED" };
  if (file !== null && (!(file instanceof Blob) || file.size === 0)) return { ok: false, error: "INVALID" };
  if (file && file.size > PROFILE_IMAGE_MAX_BYTES) return { ok: false, error: "TOO_LARGE" };

  const client = createAdminClient();
  const ids = { target_owner: user.id, target_field: kind };
  const prior = await client.rpc("get_profile_media_version", ids);
  if (prior.error) return { ok: false, error: "UNKNOWN" };
  const previous = prior.data as string | null;
  if (!file && !previous) return { ok: true };

  let version: string | null = null;
  if (file) {
    const rate = await client.rpc("consume_profile_upload", { target_owner: user.id });
    if (rate.error) return { ok: false, error: "UNKNOWN" };
    if (rate.data !== true) return { ok: false, error: "RATE_LIMITED" };
    const rendered = await renderVariants(kind, file);
    if (rendered.error) return { ok: false, error: rendered.error };
    version = randomUUID();
    const bundle = version;
    const uploads = await Promise.all(rendered.variants.map(({ width, bytes }) =>
      client.storage.from(bucket).upload(mediaPath(user.id, kind, bundle, width), bytes, {
        contentType: "image/webp", cacheControl: "0", upsert: false,
      })));
    if (uploads.some(({ error }) => error)) {
      await removeVariantSet(user.id, kind, bundle);
      return { ok: false, error: "UNKNOWN" };
    }
  }

  const commit = await client.rpc("replace_profile_media_version", { ...ids, expected: previous, replacement: version });
  if (commit.error) {
    // A timeout can occur after the database committed the change.
    const state = await client.rpc("get_profile_media_version", ids);
    if (state.error) return { ok: false, error: "UNKNOWN" };
    if (state.data !== version) {
      if (version) await removeVariantSet(user.id, kind, version);
      return { ok: false, error: "UNKNOWN" };
    }
  } else if (commit.data !== true) {
    if (version) await removeVariantSet(user.id, kind, version);
    return { ok: false, error: "CONFLICT" };
  }
  if (previous) await removeVariantSet(user.id, kind, previous);
  return { ok: true };
}

export async function readVisibleProfileImage(username: string, kind: ProfileImageKind, width: number) {
  if (!(PROFILE_IMAGE_WIDTHS[kind] as readonly number[]).includes(width)) return null;
  const client = createAdminClient();
  const { data, error } = await client.rpc("get_visible_profile_media", { target_username: username, target_field: kind });
  if (error) throw new Error("No se pudo consultar la imagen de perfil.");
  const asset = data?.[0] as { owner_id: string; version: string | null } | undefined;
  if (!asset?.version) return null;
  const image = await client.storage.from(bucket).download(mediaPath(asset.owner_id, kind, asset.version, width));
  if (image.error) {
    if (image.error.message.includes("not found")) return null;
    throw new Error("No se pudo leer la imagen de perfil.");
  }
  return image.data;
}
