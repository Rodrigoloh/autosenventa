import { createClient } from "@supabase/supabase-js";

const url = new URL(process.env.SPOT_CLEANUP_SUPABASE_URL ?? "");
const key = process.env.SPOT_CLEANUP_SERVICE_ROLE_KEY;
const apply = process.argv.includes("--apply");
const expectedOrigin = process.argv.find(arg => arg.startsWith("--confirm-origin="))?.split("=").slice(1).join("=");
if (!key || !["https:", "http:"].includes(url.protocol) || url.href !== url.origin + "/") {
  throw new Error("Set the dedicated Supabase URL and service role key.");
}
if (apply && expectedOrigin !== url.origin) {
  throw new Error("Apply requires --confirm-origin matching the exact Supabase origin.");
}
const client = createClient(url.origin, key, { auth: { persistSession: false, autoRefreshToken: false } });
const { data, error } = await client.rpc("list_spot_media_cleanup_candidates", { batch_size: 100 });
if (error) throw error;
console.log(JSON.stringify({ target: url.origin, mode: apply ? "apply" : "dry-run", candidates: data }, null, 2));
if (apply) {
  for (const { path, reason } of data) {
    if (reason !== "rejected_missing") {
      const removed = await client.storage.from("spot-media").remove([path]);
      if (removed.error) throw removed.error;
    }
    const finished = await client.rpc("finish_spot_media_cleanup", { object_path: path });
    if (finished.error) throw finished.error;
  }
  console.log(`Processed ${data.length} candidates.`);
}
