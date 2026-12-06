import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/listing-display";
import { createClient } from "@/lib/supabase/server";

type UserRow = { id: string; username: string | null; display_name: string | null; created_at: string };

export default async function UsersPage() {
  await requireRole(["staff", "admin"]);
  const supabase = await createClient();
  const [profiles, listings] = await Promise.all([
    supabase.from("profiles").select("id,username,display_name,created_at").order("created_at", { ascending: false }),
    supabase.from("listings").select("owner_id"),
  ]);
  const users = (profiles.data ?? []) as UserRow[];
  const counts = (listings.data ?? []).reduce<Record<string, number>>((result, listing) => ({ ...result, [listing.owner_id]: (result[listing.owner_id] ?? 0) + 1 }), {});
  return <><p className="etiqueta text-meta text-tabaco">Staff</p><h1 className="mt-3 titulo text-titulo-s md:text-titulo-m">Usuarios</h1><div className="mt-8 grid gap-2">{users.map((user) => <article key={user.id} className="flex flex-col justify-between gap-4 rounded-[0.75rem] bg-tarjeta p-4 sm:flex-row sm:items-center"><div><h2 className="text-guia font-medium">{user.username ? `@${user.username}` : "Usuario sin username"}</h2>{user.display_name ? <p className="text-nota text-arena">{user.display_name}</p> : null}<p className="etiqueta mt-1 text-meta text-tabaco">Alta {formatDate(user.created_at)} · {counts[user.id] ?? 0} anuncios</p></div><Link href={`/staff/usuarios/${user.id}`} className="inline-flex min-h-11 items-center rounded-full border border-borde-control px-5 text-nota hover:border-hueso">Ver usuario</Link></article>)}</div></>;
}
