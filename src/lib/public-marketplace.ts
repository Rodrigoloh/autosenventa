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
  title: string;
  year: number | null;
  variant: string | null;
  priceMxn: number | string | null;
  mileageKm: number | null;
  bodyStyle?: string | null;
  transmission?: string | null;
  city: string | null;
  stateRegion: string | null;
  isFeatured: boolean;
  featuredOrder: number | null;
  publishedAt: string | null;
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
  city: string | null;
  state_region: string | null;
  is_featured: boolean;
  featured_order: number | null;
  published_at: string | null;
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

const PUBLIC_SUMMARY_FIELDS = "id,title,year,variant,price_mxn,mileage_km,body_style,transmission,city,state_region,is_featured,featured_order,published_at,brands(name),models(name),listing_media(id,storage_path,variants,width,height,sort_order,is_cover,deletion_started_at)";

export async function getPublishedListings(listingIds?: string[]) {
  if (listingIds?.length === 0) return [];
  // La colección pública existente no tiene todavía un RPC de listado. Esta lectura
  // queda confinada al servidor, selecciona sólo campos públicos y exige published.
  const admin = createAdminClient();
  const query = admin
    .from("listings")
    .select(PUBLIC_SUMMARY_FIELDS)
    .eq("status", "published")
    .is("deletion_started_at", null)
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(240);
  const { data, error } = await (listingIds ? query.in("id", listingIds) : query);

  if (error) throw new Error("No pudimos cargar el catálogo público.");
  const rows = (data ?? []) as unknown as MarketplaceRow[];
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
  const { data: visible } = await admin.from("listings").select("id")
    .in("id", rows.map(row => row.id)).eq("status", "published").is("deletion_started_at", null);
  const visibleIds = new Set((visible ?? []).map(row => row.id));
  return rows.filter(row => visibleIds.has(row.id)).map((row) => ({
    id: row.id,
    title: row.title,
    year: row.year,
    variant: row.variant,
    priceMxn: row.price_mxn,
    mileageKm: row.mileage_km,
    bodyStyle: row.body_style,
    transmission: row.transmission,
    city: row.city,
    stateRegion: row.state_region,
    isFeatured: row.is_featured,
    featuredOrder: row.featured_order,
    publishedAt: row.published_at,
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
  })) satisfies PublicListingSummary[];
}
