import { createClient } from "@supabase/supabase-js";

const origin = new URL(process.env.LISTING_MEDIA_CLEANUP_URL ?? "").origin;
const key = process.env.LISTING_MEDIA_CLEANUP_SERVICE_ROLE_KEY;
const apply = process.argv.includes("--apply");
if (!key || (apply && !process.argv.includes(`--confirm-origin=${origin}`))) {
  throw new Error("Service key required. Apply also requires the exact --confirm-origin.");
}
const admin = createClient(origin,key,{auth:{persistSession:false,autoRefreshToken:false}});
const { data, error } = await admin.from("listing_photo_source_cleanup").select("storage_path")
  .order("created_at").limit(100);
if (error) throw error;
console.log(JSON.stringify({origin,mode:apply?"apply":"dry-run",candidates:data.length}));
if(apply) for(const {storage_path:path} of data) {
  const removed=await admin.storage.from("listing-media").remove([path]);
  if(removed.error) throw removed.error;
  const done=await admin.from("listing_photo_source_cleanup").delete().eq("storage_path",path);
  if(done.error) throw done.error;
}
