import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { LISTING_STATUS_LABELS, formatDate } from "@/lib/listing-display";
import { createClient } from "@/lib/supabase/server";
import type { ListingStatus } from "@/lib/constants";

export default async function StaffUserPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole(["staff", "admin"]);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const [profileResult, listingsResult] = await Promise.all([
    supabase.from("profiles").select("id,username,display_name,role,created_at").eq("id", id).maybeSingle(),
    supabase.from("listings").select("id,title,status,created_at").eq("owner_id", id).order("created_at", { ascending: false }),
  ]);
  if (!profileResult.data) notFound();
  const profile = profileResult.data;
  const listings = listingsResult.data ?? [];
  const counts = listings.reduce<Record<string, number>>((result, listing) => ({ ...result, [listing.status]: (result[listing.status] ?? 0) + 1 }), {});
  return <><p className="etiqueta text-meta text-tabaco">Usuario</p><h1 className="mt-3 titulo text-titulo-s md:text-titulo-m">{profile.username ? `@${profile.username}` : "Usuario sin username"}</h1>{profile.display_name ? <p className="mt-2 text-guia text-arena">{profile.display_name}</p> : null}<p className="mt-3 text-nota">Rol: <strong>{profile.role}</strong> · Alta {formatDate(profile.created_at)}</p>{profile.username ? <Link href={`/u/${profile.username}`} className="mt-4 inline-block text-nota underline underline-offset-4">Ver perfil público</Link> : null}<div className="mt-8 flex flex-wrap gap-2">{Object.entries(counts).map(([status, count]) => <span key={status} className="etiqueta rounded-full bg-hueso/10 px-3 py-1.5 text-meta">{LISTING_STATUS_LABELS[status as ListingStatus]}: {count}</span>)}</div><section className="mt-10 border-t border-linea pt-7"><h2 className="text-guia font-medium">Anuncios</h2><div className="mt-4 grid gap-2">{listings.map((listing) => <article key={listing.id} className="flex items-center justify-between gap-4 rounded-[0.75rem] bg-tarjeta p-4"><div><h3 className="font-medium">{listing.title}</h3><p className="text-nota">{LISTING_STATUS_LABELS[listing.status as ListingStatus]}</p></div>{listing.status !== "draft" ? <Link href={`/staff/anuncios/${listing.id}`} className="text-nota underline underline-offset-4">Ver detalle</Link> : null}</article>)}</div></section></>;
}
