import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function getSignedListingVideo(listingId: string) {
  const client = await createClient();
  const getPath = () => client.rpc("get_listing_video_path", { target_listing_id: listingId });
  const { data: path } = await getPath();
  if (typeof path !== "string") return null;
  const { data } = await createAdminClient().storage.from("listing-videos").createSignedUrl(path, 120);
  if (!data || (await getPath()).data !== path) return null;
  return data.signedUrl;
}
