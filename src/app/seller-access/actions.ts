"use server";

import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { assertSafeImageDimensions, detectImageMime, MAX_PHOTO_PIXELS } from "@/lib/listing-photo-validation";
import type {
  IssuedSellerInvite, SellerAccess, SellerApplication, SellerApplicationPage, SellerApplicationStatus,
  SellerDecision, SellerInvite, SellerResult, WeeklyQueueEntry,
} from "./contract";

const bucket = "seller-applications";
const maxPhotoBytes = 4 * 1024 * 1024;
const formSchema = z.object({
  brand: z.string().trim().min(1).max(80),
  model: z.string().trim().min(1).max(80),
  year: z.coerce.number().int().min(1886).max(new Date().getUTCFullYear() + 1),
  // Clave INEGI del selector; vacío (sin elegir) cuenta como ausente.
  municipality_id: z.preprocess((value) => (value === "" ? undefined : value), z.string().regex(/^\d{5}$/).optional()),
  city: z.string().trim().min(1).max(100),
  description: z.string().trim().min(20).max(600),
  photo: z.instanceof(File).refine((file) => file.size > 0 && file.size <= maxPhotoBytes),
});
const statusSchema = z.enum(["pending", "approved", "rejected"]);
type PrivateApplicationPage = { items: (Omit<SellerApplication, "photoUrl"> & { photoPath: string })[]; nextOffset: number | null };

async function sellerRpc<T>(name: string, args?: Record<string, unknown>): Promise<SellerResult<T>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error || !data) return { ok: false, code: error?.code === "42501" ? "AUTH_REQUIRED" : "UNKNOWN" };
  return data as SellerResult<T>;
}

export async function getMySellerAccess(): Promise<SellerResult<SellerAccess>> {
  return sellerRpc("get_my_seller_access");
}

export async function applyToSell(formData: FormData): Promise<SellerResult<SellerDecision>> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, code: "AUTH_REQUIRED" };
  if (!data.user.email_confirmed_at) return { ok: false, code: "EMAIL_UNCONFIRMED" };
  const access = await getMySellerAccess();
  if (!access.ok) return access;
  if (access.data.source) return { ok: false, code: "ALREADY_APPROVED" };
  if (access.data.application?.status === "pending") return { ok: false, code: "PENDING" };
  const parsed = formSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, code: parsed.error.issues.some((issue) => issue.path[0] === "photo") ? "INVALID_PHOTO" : "INVALID" };
  }
  const bytes = new Uint8Array(await parsed.data.photo.arrayBuffer());
  if (!detectImageMime(bytes)) return { ok: false, code: "INVALID_PHOTO" };
  let normalized: Buffer;
  try {
    const photo = sharp(bytes, { limitInputPixels: MAX_PHOTO_PIXELS, failOn: "warning" });
    const metadata = await photo.metadata();
    assertSafeImageDimensions(metadata.width, metadata.height);
    if ((metadata.pages ?? 1) !== 1) return { ok: false, code: "INVALID_PHOTO" };
    normalized = await photo.autoOrient().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch {
    return { ok: false, code: "INVALID_PHOTO" };
  }
  const storage = createAdminClient().storage.from(bucket);
  const path = `${data.user.id}/${randomUUID()}.webp`;
  const upload = await storage.upload(path, normalized, { contentType: "image/webp", upsert: false });
  if (upload.error) return { ok: false, code: "UNKNOWN" };
  const { brand, model, year, city, description } = parsed.data;
  const result = await sellerRpc<SellerDecision>("apply_to_sell", {
    target_brand: brand, target_model: model, target_year: year, target_city: city,
    target_municipality_id: parsed.data.municipality_id ?? null,
    target_description: description, target_photo: path,
  });
  if (!result.ok && result.code !== "UNKNOWN") await storage.remove([path]);
  return result;
}

export async function listSellerApplications(status: SellerApplicationStatus = "pending", offset = 0): Promise<SellerResult<SellerApplicationPage>> {
  if (!statusSchema.safeParse(status).success || !Number.isSafeInteger(offset) || offset < 0 || offset > 10000) {
    return { ok: false, code: "INVALID" };
  }
  const result = await sellerRpc<PrivateApplicationPage>("list_seller_applications", { target_status: status, target_offset: offset });
  if (!result.ok) return result;
  const bucketClient = createAdminClient().storage.from(bucket);
  const paths = result.data.items.map(({ photoPath }) => photoPath);
  const signed = paths.length ? (await bucketClient.createSignedUrls(paths, 300)).data : null;
  const urls = new Map(signed?.map(({ path, signedUrl }) => [path, signedUrl]));
  return { ok: true, data: { nextOffset: result.data.nextOffset, items: result.data.items.map(({ photoPath, ...item }) => ({
    ...item, photoUrl: urls.get(photoPath) || null,
  })) } };
}

export async function reviewSellerApplication(id: string, decision: "approved" | "rejected", reason: string): Promise<SellerResult<SellerDecision>> {
  const parsedReason = z.string().trim().min(decision === "rejected" ? 10 : 1).max(1000).safeParse(reason);
  if (!z.uuid().safeParse(id).success || !z.enum(["approved", "rejected"]).safeParse(decision).success || !parsedReason.success) {
    return { ok: false, code: "INVALID" };
  }
  return sellerRpc("review_seller_application", { target_id: id, target_decision: decision, target_reason: parsedReason.data });
}

export async function getMySellerInvites(): Promise<SellerResult<SellerInvite[]>> {
  return sellerRpc("get_my_seller_invites");
}

export async function getWeeklyQueue(listingIds: string[]): Promise<SellerResult<WeeklyQueueEntry[]>> {
  const parsed = z.array(z.uuid()).max(100).safeParse(listingIds);
  if (!parsed.success) return { ok: false, code: "INVALID" };
  return sellerRpc("get_weekly_queue", { target_ids: parsed.data });
}

export async function issueSellerInvites(): Promise<SellerResult<IssuedSellerInvite[]>> {
  return sellerRpc("issue_seller_invites");
}

export async function redeemSellerInvite(code: string): Promise<SellerResult<SellerAccess>> {
  if (typeof code !== "string" || code.length > 100) return { ok: false, code: "INVALID_INVITE" };
  return sellerRpc("redeem_seller_invite", { target_code: code.trim() });
}

export async function getFoundingSeller(username: string): Promise<boolean> {
  if (typeof username !== "string" || username.length > 32) return false;
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_founding_seller", { target_username: username });
  return data === true;
}
