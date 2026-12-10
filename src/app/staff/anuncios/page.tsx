import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import type { ListingStatus } from "@/lib/constants";
import { formatDate, formatMxn, LISTING_STATUS_LABELS } from "@/lib/listing-display";
import { createClient } from "@/lib/supabase/server";
import { StatusLabel } from "@/components/status-label";
import { StaffHeading } from "@/components/staff/staff-ui";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
import {
  parseStaffListingView,
  normalizeStaffListingSearch,
  STAFF_LISTING_VIEWS,
  STAFF_LISTING_VIEW_COPY,
  staffListingViewHref,
  staffListingDetailHref,
  type StaffListingView,
} from "@/lib/staff-listing-views";

type QueueListing = {
  id: string; title: string; folio: string | null; status: ListingStatus; reviewer_id: string | null;
  year: number | null; city: string | null; state_region: string | null; price_mxn: number | string | null;
  submitted_at: string | null; updated_at: string; brands: { name: string } | null; models: { name: string } | null;
  reviewer: { username: string | null } | null; listing_media: Array<{ count: number }>;
  owner: { username: string | null } | null;
};

function applyViewFilter<T extends {
  in(column: string, values: readonly string[]): T;
  eq(column: string, value: string): T;
  is(column: string, value: null): T;
}>(query: T, view: StaffListingView, viewerId: string) {
  if (view === "all") return query.in("status", ["submitted", "in_review"]);
  if (view === "pending") return query.eq("status", "submitted").is("reviewer_id", null);
  if (view === "in-review") return query.eq("status", "in_review");
  if (view === "mine") return query.eq("status", "in_review").eq("reviewer_id", viewerId);
  if (view === "changes-requested") return query.eq("status", "changes_requested");
  if (view === "published") return query.eq("status", "published");
  return query.eq("status", "paused");
}

function itemBadge(item: QueueListing, viewerId: string) {
  if (item.status === "submitted") return "Pendiente de revisión";
  if (item.status === "in_review" && item.reviewer_id === viewerId) return "En revisión · Asignado a ti";
  if (item.status === "in_review") return item.reviewer?.username ? `En revisión por @${item.reviewer.username}` : "En revisión por otro miembro de staff";
  return LISTING_STATUS_LABELS[item.status];
}

export default async function ReviewQueuePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewer = await requireRole(["staff", "admin"]);
  const params = await searchParams;
  const view = parseStaffListingView(params.view);
  if (!view) redirect("/staff/anuncios?view=pending");
  const search = normalizeStaffListingSearch(params.q);
  if (search === null) redirect(staffListingViewHref(view));
  const supabase = await createClient();
  const fields = "id,title,folio,status,reviewer_id,year,city,state_region,price_mxn,submitted_at,updated_at,brands(name),models(name),owner:profiles!listings_owner_id_fkey(username),reviewer:profiles!listings_reviewer_id_fkey(username),listing_media(count)";
  const needle = search.toLocaleLowerCase("es-MX");
  const folio = /^(?:drvn-)?[0-9]+$/.test(needle) ? `DRVN-${needle.replace(/^drvn-/, "")}` : null;
  const baseQuery = supabase.from("listings").select(fields);
  const { data } = await applyViewFilter(baseQuery, view, viewer.id).order("updated_at", { ascending: false });
  const viewItems = (data ?? []) as unknown as QueueListing[];
  const items = search ? viewItems.filter((item) => (folio !== null && item.folio === folio) || [
    item.id, item.title, item.owner?.username, item.brands?.name, item.models?.name,
  ].some((value) => value?.toLocaleLowerCase("es-MX").includes(needle))) : viewItems;
  if (folio && !items.some((item) => item.folio === folio)) {
    const exactQuery = supabase.from("listings").select(fields).eq("folio", folio);
    const { data: matches } = await applyViewFilter(exactQuery, view, viewer.id).limit(1);
    const exactMatches = (matches ?? []) as unknown as QueueListing[];
    items.unshift(...exactMatches);
  }
  const copy = STAFF_LISTING_VIEW_COPY[view];

  const pill = "min-h-11 rounded-full border px-4 py-2.5 text-nota";
  return <div className="grid gap-6">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <StaffHeading eyebrow="Revisión" title={copy.title}>{copy.countLabel(items.length)}</StaffHeading>
      {view !== "all" ? <Link href="/staff/anuncios" className={cn("text-nota text-hueso underline underline-offset-4", focusRing)}>Todas las revisiones</Link> : null}
    </div>
    <nav aria-label="Filtros de anuncios staff" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {STAFF_LISTING_VIEWS.map((candidate) => (
        <Link
          key={candidate}
          href={staffListingViewHref(candidate, search)}
          aria-current={candidate === view ? "page" : undefined}
          className={cn(pill, "shrink-0", candidate === view ? "border-hueso bg-hueso text-noche" : "border-borde-control text-arena hover:text-hueso", focusRing)}
        >
          {STAFF_LISTING_VIEW_COPY[candidate].title}
        </Link>
      ))}
    </nav>
    <form method="get" action="/staff/anuncios" role="search" className="flex flex-col gap-3 sm:flex-row sm:items-end">
      {view !== "all" ? <input type="hidden" name="view" value={view} /> : null}
      <label className="flex-1 text-nota text-arena">Buscar anuncios
        <input name="q" defaultValue={search} maxLength={100} placeholder="Username, marca, modelo, título, folio o ID"
          className="mt-2 min-h-12 w-full rounded-full border border-borde-control bg-campo px-4 text-base text-hueso placeholder:text-arena focus-visible:outline-2 focus-visible:outline-hueso" />
      </label>
      <button className={cn("min-h-12 rounded-full bg-hueso px-6 text-nota font-medium text-noche", focusRing)}>Buscar</button>
      {search ? <Link href={staffListingViewHref(view)} className={cn("inline-flex min-h-12 items-center justify-center px-3 text-nota underline underline-offset-4", focusRing)}>Limpiar búsqueda</Link> : null}
    </form>
    {search ? <p className="text-nota text-arena">{items.length} {items.length === 1 ? "resultado" : "resultados"} para “{search}” en {copy.title.toLowerCase()}.</p> : null}
    {items.length ? (
      <ul className="grid gap-2">
        {items.map((item) => (
          <li key={item.id}>
            <article className="grid gap-3 rounded-[0.75rem] bg-tarjeta p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <StatusLabel status={item.status} label={itemBadge(item, viewer.id)} />
                <h2 className="mt-2.5 truncate text-guia font-medium">{item.title}</h2>
                {item.folio ? <p className="text-meta text-arena">{item.folio}</p> : null}
                <p className="mt-1 text-nota text-arena">{[item.year, item.brands?.name, item.models?.name].filter(Boolean).join(" · ")} · {[item.city, item.state_region].filter(Boolean).join(", ")}</p>
                <p className="etiqueta mt-2 text-meta text-arena">{formatMxn(item.price_mxn)} · {item.listing_media[0]?.count ?? 0} fotos · {item.submitted_at ? `Enviado ${formatDate(item.submitted_at)}` : `Actualizado ${formatDate(item.updated_at)}`}</p>
              </div>
              <Link href={staffListingDetailHref(item.id, view, search)} className={cn("inline-flex min-h-11 items-center justify-center rounded-full border border-borde-control px-5 text-nota hover:border-hueso", focusRing)}>
                {item.status === "submitted" ? "Revisar anuncio" : item.status === "published" ? "Ver publicación" : "Abrir anuncio"}
              </Link>
            </article>
          </li>
        ))}
      </ul>
    ) : <p className="rounded-[0.75rem] border border-dashed border-punteado p-6 text-nota text-arena">{search ? `No encontramos anuncios para “${search}” dentro de ${copy.title.toLowerCase()}.` : copy.empty}</p>}
  </div>;
}
