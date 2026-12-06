"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
export async function updateListingQualitySettings(weights:Record<string,number>,editorialMinScore:number,reason:string,expectedRevision:number){
 const client=await createClient();const {data,error}=await client.rpc("update_listing_quality_settings",{target_weights:weights,target_min_score:editorialMinScore,target_reason:reason,expected_revision:expectedRevision});
 if(error)return {ok:false as const,code:["FORBIDDEN","INVALID","CONFLICT"].find(x=>error.message.includes(x))??"UNKNOWN"};
 revalidatePath("/","layout");return {ok:true as const,data};
}
