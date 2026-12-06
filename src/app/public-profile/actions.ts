"use server";

import { z } from "zod";
import { usernameSchema } from "@/lib/auth-validation";
import { changeProfileImage } from "@/lib/profile-image-service";
import {
  normalizeProfileInstagram, PROFILE_BIO_MAX,
  type OwnProfile, type ProfileActionResult, type ProfileFields, type ProfileImageKind,
  type ProfileModerationField, type PublicProfile,
} from "@/lib/public-profile-contract";
import { createClient } from "@/lib/supabase/server";

const fieldsSchema = z.object({
  bio: z.string().trim().refine((value) => Array.from(value).length <= PROFILE_BIO_MAX),
  cityId: z.string().regex(/^\d{5}$/).nullable(),
  instagram: z.string().trim().max(100),
});
const moderationSchema = z.object({
  username: usernameSchema, field: z.enum(["avatar", "cover", "bio"]), hidden: z.boolean(), reason: z.string().trim().min(1).max(500),
});

export async function getPublicProfile(username: string): Promise<PublicProfile | null> {
  const parsed = usernameSchema.safeParse(username);
  if (!parsed.success) return null;
  const client = await createClient();
  const { data, error } = await client.rpc("get_public_profile_details", { target_username: parsed.data });
  if (error) throw new Error("No se pudo cargar el perfil público.");
  return data as PublicProfile | null;
}

export async function getMyProfile(): Promise<OwnProfile | null> {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return null;
  const { data, error } = await client.rpc("get_my_profile_details");
  if (error) throw new Error("No se pudo cargar la configuración del perfil.");
  return data as OwnProfile | null;
}

export async function updateFields(fields: ProfileFields): Promise<ProfileActionResult> {
  const parsed = fieldsSchema.safeParse(fields);
  if (!parsed.success) return { ok: false, error: "INVALID" };
  const { bio, cityId, instagram } = parsed.data;
  const handle = normalizeProfileInstagram(instagram);
  if (instagram && !handle) return { ok: false, error: "INVALID" };

  const client = await createClient();
  const { data, error } = await client.rpc("update_my_profile_details", {
    target_bio: bio, target_city: cityId, target_instagram: handle,
  });
  if (error) return { ok: false, error: error.code === "42501" ? "AUTH_REQUIRED" : "UNKNOWN" };
  return data === true ? { ok: true } : { ok: false, error: "INVALID" };
}

export async function uploadImage(kind: ProfileImageKind, file: Blob): Promise<ProfileActionResult> {
  if (!(file instanceof Blob)) return { ok: false, error: "INVALID" };
  return changeProfileImage(kind, file);
}

export async function removeImage(kind: ProfileImageKind): Promise<ProfileActionResult> {
  return changeProfileImage(kind, null);
}

export async function moderateProfileField(
  username: string, field: ProfileModerationField, hidden: boolean, reason: string,
): Promise<ProfileActionResult> {
  const parsed = moderationSchema.safeParse({ username, field, hidden, reason });
  if (!parsed.success) return { ok: false, error: "INVALID" };
  const client = await createClient();
  const { data, error } = await client.rpc("moderate_profile_field", {
    target_username: parsed.data.username, target_field: parsed.data.field,
    target_hidden: parsed.data.hidden, target_reason: parsed.data.reason,
  });
  if (data === "OK") return { ok: true };
  if (data === "INVALID" || data === "NOT_FOUND" || data === "FORBIDDEN" || data === "AUTH_REQUIRED") return { ok: false, error: data };
  return { ok: false, error: error?.code === "42501" ? "AUTH_REQUIRED" : "UNKNOWN" };
}
