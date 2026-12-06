import "server-only";

import { PUBLIC_LISTING_PHOTO_TTL, type ListingVariantManifest } from "@/lib/listing-photo-variants";
import { createAdminClient } from "@/lib/supabase/admin";

export type PublicListingPhoto = {
  id: string;
  url: string | null;
  width: number;
  height: number;
  sortOrder: number;
  isCover: boolean;
};

export type PublicListingSummary = {
  id: string;
  completenessScore?: number;
  title: string;
  year: number | null;
  variant: string | null;
  priceMxn: number | string | null;
  mileageKm: number | null;
  bodyStyle?: string | null;
  engine: string | null;
  transmission: string | null;
  city: string | null;
  stateRegion: string | null;
  isFeatured: boolean;
  featuredOrder: number | null;
  publishedAt: string | null;
  updatedAt: string | null;
  brandName: string | null;
  modelName: string | null;
  photos: PublicListingPhoto[];
};

type MarketplaceRow = {
  id: string;
  title: string;
  year: number | null;
  variant: string | null;
  price_mxn: number | string | null;
  mileage_km: number | null;
  body_style: string | null;
  transmission: string | null;
  engine: string | null;
  city: string | null;
  state_region: string | null;
  is_featured: boolean;
  featured_order: number | null;
  brands: { name: string } | null;
  models: { name: string } | null;
  listing_media: Array<{
    id: string;
    storage_path: string;
    variants: ListingVariantManifest | null;
    width: number | null;
    height: number | null;
    sort_order: number;
    is_cover: boolean;
    deletion_started_at: string | null;
  }>;
};

const PUBLIC_SUMMARY_FIELDS = "id,title,year,variant,price_mxn,mileage_km,body_style,engine,transmission,city,state_region,is_featured,featured_order,brands(name),models(name),listing_media(id,storage_path,variants,width,height,sort_order,is_cover,deletion_started_at)";

type PublicDateRow = { listing_id: string; published_at: string | null; updated_at: string | null };

export async function getPublishedListings(listingIds?: string[]) {
  if (listingIds?.length === 0) return [];
  const admin = createAdminClient();
  const datesResult = await admin.rpc("get_public_listing_dates", { target_ids: listingIds ?? null });
  if (datesResult.error) throw new Error("No pudimos ordenar el catálogo público.");
  const dates = (datesResult.data ?? []) as PublicDateRow[];
  if (!dates.length) return [];

  // Sólo se firman los medios de filas públicas seleccionadas. La visibilidad se
  // verifica de nuevo antes de devolver la tarjeta.
  const batchSize = 100;
  const batches = Array.from({ length: Math.ceil(dates.length / batchSize) }, (_, index) =>
    dates.slice(index * batchSize, (index + 1) * batchSize).map((entry) => entry.listing_id),
  );
  const results = await Promise.all(batches.map((ids) => admin
    .from("listings")
    .select(PUBLIC_SUMMARY_FIELDS)
    .eq("status", "published")
    .is("deletion_started_at", null)
    .in("id", ids),
  ));

  if (results.some(({ error }) => error)) throw new Error("No pudimos cargar el catálogo público.");
  const scoreResult=await admin.rpc("get_public_listing_scores",{target_ids:dates.map(row=>row.listing_id)});
  if(scoreResult.error)throw new Error("No pudimos consultar el puntaje público.");
  const scores=new Map<string,number>((scoreResult.data??[]).map((row:{listing_id:string;score:number})=>[row.listing_id,row.score]));
  const rows = results.flatMap(({ data }) => (data ?? []) as unknown as MarketplaceRow[]);
  const paths = rows.flatMap((row) => row.listing_media)
    .filter((photo) => !photo.deletion_started_at && photo.width && photo.height)
    .map((photo) => photo.variants?.card?.path ?? photo.storage_path);
  const signedByPath = new Map<string, string>();

  if (paths.length) {
    const { data: signed } = await admin.storage.from("listing-media").createSignedUrls(paths, PUBLIC_LISTING_PHOTO_TTL);
    for (const item of signed ?? []) {
      if (item.path && item.signedUrl) signedByPath.set(item.path, item.signedUrl);
    }
  }

  if (!rows.length) return [];
  const visible = await Promise.all(batches.map((ids) => admin.from("listings").select("id")
    .in("id", ids).eq("status", "published").is("deletion_started_at", null),
  ));
  const visibleIds = new Set(visible.flatMap(({ data }) => (data ?? []).map(({ id }) => id)));
  const rowsById = new Map(rows.map((row) => [row.id, row]));
  return dates.flatMap((datesRow) => {
    const row = rowsById.get(datesRow.listing_id);
    if (!row || !visibleIds.has(row.id)) return [];
    return [{
      id: row.id,
      title: row.title,
      completenessScore:scores.get(row.id),
      year: row.year,
      variant: row.variant,
      priceMxn: row.price_mxn,
      mileageKm: row.mileage_km,
      bodyStyle: row.body_style,
      engine: row.engine,
      transmission: row.transmission,
      city: row.city,
      stateRegion: row.state_region,
      isFeatured: row.is_featured,
      featuredOrder: row.featured_order,
      publishedAt: datesRow.published_at,
      updatedAt: datesRow.updated_at,
      brandName: row.brands?.name ?? null,
      modelName: row.models?.name ?? null,
      photos: row.listing_media
        .filter((photo) => !photo.deletion_started_at && photo.width && photo.height)
        .sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.sort_order - b.sort_order)
        .map((photo) => ({
          id: photo.id,
          url: signedByPath.get(photo.variants?.card?.path ?? photo.storage_path) ?? null,
          width: photo.variants?.card?.width ?? photo.width!,
          height: photo.variants?.card?.height ?? photo.height!,
          sortOrder: photo.sort_order,
          isCover: photo.is_cover,
        })),
    }] satisfies PublicListingSummary[];
  });
}
