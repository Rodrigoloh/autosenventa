// Only removes paths queued by a receipt replacement, removal or failed commit.
// Default is read-only. Run with --apply after checking the environment target.
import { createClient } from '@supabase/supabase-js';
const client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const {data,error}=await client.from('listing_service_receipt_cleanup').select('storage_path').order('created_at').limit(100);
if(error)throw error;
console.log({queued:data.length,apply:process.argv.includes('--apply')});
if(process.argv.includes('--apply'))for(const {storage_path:path} of data){
 if(!/^[a-f0-9-]{36}\/[a-f0-9-]{36}\/[a-f0-9-]{36}$/i.test(path))throw Error('Unexpected path');
 const active=await client.from('listing_service_receipts').select('service_id').eq('storage_path',path);
 if(active.error)throw active.error;if(active.data.length)continue;
 const removed=await client.storage.from('service-receipts').remove([path]);if(removed.error)throw removed.error;
 const deleted=await client.from('listing_service_receipt_cleanup').delete().eq('storage_path',path);if(deleted.error)throw deleted.error;
}
