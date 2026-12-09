"use server";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type {
  AppRole, ProfileModerationItem, ProfileModerationPage, ProfileModerationState, SellerInviteStats,
  SellerProgramSettings, StaffDashboard, StaffOperationResult, UsersWithRolesPage,
} from "./operations-contract";

const roles = z.enum(["user", "staff", "admin"]);
const validSettings = z.object({
  enabled: z.boolean(),
  weeklyLimit: z.number().int().min(1).max(100_000),
  activeListingLimit: z.number().int().min(1).max(1000),
  invitesPerSeller: z.number().int().min(0).max(50),
}).strict();

async function callStaffRpc<T>(name: string, params?: Record<string, unknown>): Promise<StaffOperationResult<T>> {
  const client = await createClient();
  const { data, error } = await client.rpc(name, params);
  if (error || !data) return { ok: false, code: error?.code === "42501" ? "AUTH_REQUIRED" : "UNKNOWN" };
  return data as StaffOperationResult<T>;
}

export async function getStaffDashboard(): Promise<StaffOperationResult<StaffDashboard>> {
  return callStaffRpc("get_staff_dashboard");
}

export async function listUsersWithRoles(query = "", offset = 0): Promise<StaffOperationResult<UsersWithRolesPage>> {
  const search = z.string().trim().max(100).safeParse(query);
  if (!search.success || !Number.isSafeInteger(offset) || offset < 0 || offset > 100_000) return { ok: false, code: "INVALID" };
  return callStaffRpc("list_users_with_roles", { query: search.data, target_offset: offset });
}

export async function setUserRole(
  userId: string, role: AppRole, reason: string,
): Promise<StaffOperationResult<{ userId: string; role: AppRole }>> {
  const input = z.object({ userId: z.uuid(), role: roles, reason: z.string().trim().min(1).max(500) }).safeParse({ userId, role, reason });
  if (!input.success) return { ok: false, code: "INVALID" };
  return callStaffRpc("set_user_role", { target_user: input.data.userId, target_role: input.data.role, target_reason: input.data.reason });
}

export async function getSellerProgramSettings(): Promise<StaffOperationResult<SellerProgramSettings>> {
  return callStaffRpc("get_seller_program_settings");
}

export async function updateSellerProgramSettings(settings: SellerProgramSettings): Promise<StaffOperationResult<SellerProgramSettings>> {
  const input = validSettings.safeParse(settings);
  if (!input.success) return { ok: false, code: "INVALID" };
  return callStaffRpc("update_seller_program_settings", {
    target_enabled: input.data.enabled, target_weekly_limit: input.data.weeklyLimit,
    target_active_limit: input.data.activeListingLimit, target_invites: input.data.invitesPerSeller,
  });
}

export async function getSellerInviteStats(): Promise<StaffOperationResult<SellerInviteStats>> {
  return callStaffRpc("get_seller_invite_stats");
}

type PrivateModerationPage = {
  items: (Omit<ProfileModerationItem, "imageUrl"> & { imagePath: string | null })[];
  nextOffset: number | null;
};

export async function listProfileModeration(
  state: ProfileModerationState = "all", offset = 0,
): Promise<StaffOperationResult<ProfileModerationPage>> {
  if (!z.enum(["all", "visible", "hidden"]).safeParse(state).success
      || !Number.isSafeInteger(offset) || offset < 0 || offset > 10_000) return { ok: false, code: "INVALID" };

  const result = await callStaffRpc<PrivateModerationPage>("list_profile_moderation", {
    target_state: state, target_offset: offset,
  });
  if (!result.ok) return result;

  const paths = result.data.items.flatMap(({ imagePath }) => imagePath ? [imagePath] : []);
  const signed = paths.length ? (await createAdminClient().storage.from("profile-images").createSignedUrls(paths, 120)).data : null;
  const urls = new Map(signed?.map(({ path, signedUrl }) => [path, signedUrl]));
  const items = result.data.items.map(({ imagePath, ...item }) => ({
    ...item, imageUrl: imagePath ? urls.get(imagePath) || null : null,
  }));
  return { ok: true, data: { items, nextOffset: result.data.nextOffset } };
}
