"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { InviteCard, InvitePreview, InviteResult, InviteRow, InviteType, IssuedInvite } from "@/lib/invitacion";

const typeSchema = z.enum(["seller_founder", "staff_founder", "seller"]);
const uuid = z.uuid();

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<InviteResult<T>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error || !data) return { ok: false, code: error?.code === "42501" ? "FORBIDDEN" : "UNKNOWN" };
  return data as InviteResult<T>;
}

/** Pública (anon y con sesión). Registra la primera apertura. */
export async function getInvitePreview(code: string): Promise<InvitePreview> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_invite_preview", { code });
  return error || !data ? { status: "invalid" } : (data as InvitePreview);
}

export async function nextInviteNumber(type: InviteType) {
  return rpc<{ type: InviteType; founderSeries: "VF" | "EF" | null; founderNumber: number | null; folio: string | null }>("next_invite_number", { target_type: typeSchema.parse(type) });
}

const issueSchema = z.object({
  type: typeSchema,
  name: z.string().trim().min(1).max(80),
  car: z.string().trim().max(40).optional(),
  days: z.union([z.literal(7), z.literal(14), z.literal(30)]),
  messenger: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(30).optional(),
});

export async function issueInvite(input: z.input<typeof issueSchema>): Promise<InviteResult<IssuedInvite>> {
  const parsed = issueSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "INVALID" };
  const { type, name, car, days, messenger, phone } = parsed.data;
  return rpc("issue_invite", {
    target_type: type, car_label: type === "staff_founder" ? null : car || null, invitee_name: name,
    messenger_url: messenger || null, phone: phone || null,
    expires_at: new Date(Date.now() + days * 86_400_000).toISOString(),
  });
}

export async function listInvites(offset = 0) {
  return rpc<{ items: InviteRow[]; total: number }>("list_invites", { target_offset: Math.max(0, Math.trunc(offset)) });
}

/** Reenviar: mismo código y folio, vigencia renovada (14 días). Revocar: solo sin canjear. */
export async function manageInvite(id: string, action: "resend" | "revoke"): Promise<InviteResult<IssuedInvite | null>> {
  if (!uuid.safeParse(id).success || (action !== "resend" && action !== "revoke")) return { ok: false, code: "INVALID" };
  const result = await rpc<IssuedInvite>("manage_invite", { target_id: id, target_action: action });
  return action === "revoke" && result.ok ? { ok: true, data: null } : result;
}

export async function setInviteExample(id: string | null): Promise<InviteResult<string | null>> {
  if (id !== null && !uuid.safeParse(id).success) return { ok: false, code: "INVALID" };
  return rpc("set_invite_example_listing", { target_id: id });
}

/** Buscador del ejemplo: solo publicados, por folio («DRVN-1042» o «1042») o título. */
export async function searchExampleListings(query: string): Promise<InviteCard[]> {
  const q = query.trim().slice(0, 80);
  if (q.length < 2) return [];
  const supabase = await createClient();
  const digits = q.match(/^(?:drvn-?)?(\d{3,})$/i)?.[1];
  let request = supabase.from("listings").select("id,folio,title,price_mxn,city").eq("status", "published").is("deletion_started_at", null).limit(8);
  request = digits ? request.eq("folio", `DRVN-${digits}`) : request.ilike("title", `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
  const { data } = await request;
  return (data ?? []).map((row) => ({ id: row.id, folio: row.folio, title: row.title, priceMxn: row.price_mxn, city: row.city, cover: null }));
}

/**
 * «Pedir otra invitación» desde una invitación vencida.
 * request_invite_renewal (anon o con sesión): idempotente; staff la ve como «Pidió otra» en la lista.
 */
export async function requestNewInvite(code: string): Promise<InviteResult<null>> {
  if (!/^[0-9a-f]{48}$/i.test(code)) return { ok: false, code: "INVALID_INVITE" };
  return rpc("request_invite_renewal", { code });
}

/** Ejemplo guardado (o null si se quitó o dejó de ser público). */
export async function getInviteExample() {
  return rpc<InviteCard | null>("get_invite_example_listing");
}
