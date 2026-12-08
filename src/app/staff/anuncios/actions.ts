"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { sellerListingError, type SellerListingError } from "@/lib/seller-listing-errors";
import { createClient } from "@/lib/supabase/server";
import { parseStaffListingView, STAFF_LISTING_VIEWS, staffListingViewHref } from "@/lib/staff-listing-views";

export type ClaimActionState = { status: "idle" | "success" | "error"; message?: string };
export type ReviewDecisionState = { status: "idle" | "success" | "error"; message?: string; code?: SellerListingError };
export type PublicationControlState = { status: "idle" | "success" | "error"; message?: string };
export type PublicationControlOperation = "pause" | "resume" | "return_to_review";

const OWN_LISTING_REVIEW_MESSAGE = "Otra persona de staff debe revisar tu anuncio.";

function revalidateStaffQueues() {
  revalidatePath("/staff");
  revalidatePath("/staff/anuncios");
  for (const view of STAFF_LISTING_VIEWS) revalidatePath(staffListingViewHref(view));
}

export async function claimListingForReviewAction(
  listingId: string,
  _previousState: ClaimActionState,
  _formData: FormData,
): Promise<ClaimActionState> {
  void _previousState;
  void _formData;
  await requireRole(["staff", "admin"]);
  if (!z.uuid().safeParse(listingId).success) return { status: "error", message: "El anuncio no es válido." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("claim_listing_for_review", { target_listing_id: listingId }).single();
  if (error || !data) return { status: "error", message: "No pudimos tomar la revisión." };
  const result = data as { success: boolean; conflict_code: string | null };
  if (!result.success) return {
    status: "error",
    message: result.conflict_code === "own_listing" ? OWN_LISTING_REVIEW_MESSAGE : "Otro miembro de staff tomó esta revisión.",
  };
  revalidateStaffQueues();
  revalidatePath(`/staff/anuncios/${listingId}`);
  return { status: "success", message: "Revisión asignada a tu cuenta." };
}

export async function decideListingReviewAction(
  listingId: string,
  _previousState: ReviewDecisionState,
  formData: FormData,
): Promise<ReviewDecisionState> {
  await requireRole(["staff", "admin"]);
  if (!z.uuid().safeParse(listingId).success) return { status: "error", message: "El anuncio no es válido." };
  const decision = formData.get("decision")?.toString();
  if (!decision || !["approved", "changes_requested", "rejected"].includes(decision)) {
    return { status: "error", message: "La decisión no es válida." };
  }
  const message = formData.get("message")?.toString().trim() || null;
  const returnView = parseStaffListingView(formData.get("return_view")?.toString()) ?? "all";
  if (decision !== "approved" && (message?.length ?? 0) < 20) {
    return { status: "error", message: "Escribe un mensaje de al menos 20 caracteres." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("decide_listing_review", {
    target_listing_id: listingId,
    target_decision: decision,
    target_message: message,
  }).single();
  const limit = sellerListingError(error?.message);
  if (limit) return { status: "error", ...limit };
  if (error || !data) return { status: "error", message: "No pudimos registrar la decisión de forma segura." };
  const result = data as { success: boolean; conflict_code: string | null };
  if (result.conflict_code === "own_listing") return { status: "error", message: OWN_LISTING_REVIEW_MESSAGE };
  if (!result.success) return { status: "error", message: result.conflict_code === "message_too_short" ? "Escribe un mensaje de al menos 20 caracteres." : result.conflict_code === "not_assigned" ? "Sólo el revisor asignado puede decidir." : "La revisión ya fue decidida por otra sesión." };
  const { data: owner } = await supabase.from("listings").select("owner:profiles!listings_owner_id_fkey(username)").eq("id", listingId).maybeSingle();
  revalidateStaffQueues(); revalidatePath(`/staff/anuncios/${listingId}`);
  revalidatePath("/cuenta"); revalidatePath("/cuenta/anuncios");
  revalidatePath(`/cuenta/anuncios/${listingId}/editar`);
  revalidatePath(`/cuenta/anuncios/${listingId}/vista-previa`);
  if (decision === "approved") {
    revalidatePath(`/autos/${listingId}`);
    const username = (owner?.owner as unknown as { username: string | null } | null)?.username;
    if (username) revalidatePath(`/u/${username}`);
  }
  redirect(`/staff/anuncios/${listingId}?result=${decision === "approved" ? "published" : decision}&from=${returnView}`);
}

export async function controlListingPublicationAction(
  listingId: string,
  operation: PublicationControlOperation,
  _previousState: PublicationControlState,
  formData: FormData,
): Promise<PublicationControlState> {
  await requireRole(["staff", "admin"]);
  if (!z.uuid().safeParse(listingId).success) return { status: "error", message: "El anuncio no es válido." };
  const returnView = parseStaffListingView(formData.get("return_view")?.toString()) ?? "all";
  const reason = formData.get("reason")?.toString().trim() ?? "";
  if (operation !== "resume" && (reason.length < 20 || reason.length > 2000)) {
    return { status: "error", message: "Escribe un motivo de 20 a 2000 caracteres." };
  }

  const supabase = await createClient();
  const { data: listing } = await supabase.from("listings")
    .select("owner:profiles!listings_owner_id_fkey(username)").eq("id", listingId).maybeSingle();
  const rpc = operation === "pause"
    ? supabase.rpc("pause_listing_publication", { target_listing_id: listingId, target_reason: reason })
    : operation === "resume"
      ? supabase.rpc("resume_listing_publication", { target_listing_id: listingId })
      : supabase.rpc("return_listing_to_review", { target_listing_id: listingId, target_reason: reason });
  const { data, error } = await rpc.single();
  if (error || !data) return { status: "error", message: "No pudimos actualizar la publicación de forma segura." };
  const result = data as { success: boolean; conflict_code: string | null };
  if (result.conflict_code === "own_listing") return { status: "error", message: OWN_LISTING_REVIEW_MESSAGE };
  if (!result.success) return {
    status: "error",
    message: result.conflict_code === "reason_invalid"
      ? "Escribe un motivo de 20 a 2000 caracteres."
      : "El anuncio cambió de estado en otra sesión. Actualiza la página.",
  };

  revalidateStaffQueues();
  revalidatePath(`/staff/anuncios/${listingId}`);
  revalidatePath("/cuenta");
  revalidatePath("/cuenta/anuncios");
  revalidatePath(`/cuenta/anuncios/${listingId}/vista-previa`);
  revalidatePath(`/autos/${listingId}`);
  const username = (listing?.owner as unknown as { username: string | null } | null)?.username;
  if (username) revalidatePath(`/u/${username}`);
  const resultCode = operation === "pause" ? "paused" : operation === "resume" ? "resumed" : "returned_to_review";
  const destinationView = operation === "pause" ? "paused" : operation === "return_to_review" ? "mine" : returnView;
  redirect(`/staff/anuncios/${listingId}?result=${resultCode}&from=${destinationView}`);
}

export type SelfApprovalState = { status: "idle" | "error"; message?: string };

/**
 * «Publicar (autoaprobación)» del superadmin en su propio anuncio (BR-32): el flujo vigente, sin atajos.
 * Toma la revisión si sigue enviada y aprueba; la base deja «autoaprobado por superadmin» en el historial.
 */
export async function selfApproveListingAction(listingId: string): Promise<SelfApprovalState> {
  const viewer = await requireRole(["superadmin"]);
  if (!z.uuid().safeParse(listingId).success) return { status: "error", message: "El anuncio no es válido." };
  const supabase = await createClient();
  const { data: listing } = await supabase.from("listings").select("owner_id,status,reviewer_id").eq("id", listingId).maybeSingle();
  if (!listing || listing.owner_id !== viewer.id) return { status: "error", message: "Solo puedes autoaprobar tus propios anuncios." };
  if (listing.status === "submitted") {
    const claim = await supabase.rpc("claim_listing_for_review", { target_listing_id: listingId }).single();
    const claimed = claim.data as { success: boolean; conflict_code: string | null } | null;
    if (claim.error || !claimed?.success) return { status: "error", message: "No pudimos tomar la revisión. Recarga la página." };
  } else if (listing.status !== "in_review" || listing.reviewer_id !== viewer.id) {
    return { status: "error", message: "El anuncio ya no está esperando revisión." };
  }
  const decision = await supabase.rpc("decide_listing_review", { target_listing_id: listingId, target_decision: "approved", target_message: null }).single();
  const limit = sellerListingError(decision.error?.message);
  if (limit) return { status: "error", message: limit.message };
  const decided = decision.data as { success: boolean; conflict_code: string | null } | null;
  if (decision.error || !decided?.success) return { status: "error", message: "No pudimos publicarlo. Recarga la página e intenta de nuevo." };
  revalidateStaffQueues(); revalidatePath(`/staff/anuncios/${listingId}`);
  revalidatePath("/cuenta/anuncios"); revalidatePath(`/autos/${listingId}`);
  redirect(`/staff/anuncios/${listingId}?result=published`);
}
