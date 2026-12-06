import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const item = z.object({ key:z.string(), label:z.string(), points:z.number().int().min(0).max(100), earned:z.number().int().min(0).max(100), hint:z.string().nullable() });
export const completenessSchema=z.object({score:z.number().int().min(0).max(100),breakdown:z.array(item)});
export type ListingCompleteness=z.infer<typeof completenessSchema>;
export type ReadinessItem={key:string;label:string;step:string;level:"required"|"recommended";satisfied:boolean;hint:string|null};
export type ListingReadiness={canSubmit:boolean;items:ReadinessItem[];steps:Array<{key:string;requiredComplete:boolean;recommendedComplete:boolean}>};

export async function getListingCompleteness(listingId:string):Promise<ListingCompleteness>{
 const client=await createClient();const {data,error}=await client.rpc("get_listing_completeness",{target_listing_id:listingId});
 if(error)throw new Error("No pudimos consultar el puntaje de la ficha.");return completenessSchema.parse(data);
}
export async function getListingReadiness(listingId:string,attestationsAccepted=false):Promise<ListingReadiness>{
 const client=await createClient();const {data,error}=await client.rpc("get_listing_readiness",{target_listing_id:listingId,target_attestations:attestationsAccepted});
 if(error)throw new Error("No pudimos consultar los requisitos de revisión.");return data as ListingReadiness;
}
export async function getListingQualitySettings(){
 const client=await createClient();const result=await client.rpc("get_listing_quality_settings");if(result.error)throw new Error("No autorizado.");return result.data as {revision:number;weights:Record<string,number>;editorial_min_score:number};
}

export async function getListingCompletenessWeights() {
 const client = await createClient();
 const { data, error } = await client.rpc("get_listing_completeness_weights");
 if (error) throw new Error("No pudimos consultar los pesos de la ficha.");
 return z.record(z.string(), z.number().int().min(0).max(60)).parse(data);
}
