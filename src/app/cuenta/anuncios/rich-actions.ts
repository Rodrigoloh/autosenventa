"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const uuid=z.uuid(); const clean=(v:FormDataEntryValue|null)=>String(v??"").trim();
const list=(value:string)=>value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);

export async function saveRichListingAction(listingId:string,formData:FormData){
 const viewer=await requireUser(); if(!uuid.safeParse(listingId).success)return; const supabase=await createClient();
 const {data:listing}=await supabase.from("listings").select("id,status").eq("id",listingId).eq("owner_id",viewer.id).in("status",["draft","changes_requested"]).maybeSingle(); if(!listing)return;
 const vinRaw=clean(formData.get("vin")).replace(/[^a-z0-9]/gi,"").toUpperCase(); if(vinRaw&&!/^[A-HJ-NPR-Z0-9]{17}$/.test(vinRaw))redirect(`/cuenta/anuncios/${listingId}/editar?rich=error`);
 const ownership={listing_id:listingId,owned_since_month:clean(formData.get("owned_since_month"))||null,owned_since_year:clean(formData.get("owned_since_year"))||null,known_owner_count:clean(formData.get("known_owner_count"))||"unknown",ownership_notes:clean(formData.get("ownership_notes"))||null,originality_status:clean(formData.get("originality_status"))||"unknown",vin:vinRaw||null};
 const documentation={listing_id:listingId,legal_origin:clean(formData.get("legal_origin"))||null,registration_region:clean(formData.get("registration_region"))||null,document_type:clean(formData.get("document_type"))||null,taxes_current:clean(formData.get("taxes_current"))||"unknown",registration_card:clean(formData.get("registration_card"))||"unknown",emissions_status:clean(formData.get("emissions_status"))||"unknown",insurance_current:clean(formData.get("insurance_current"))||"unknown",keys_count:clean(formData.get("keys_count"))||null,owners_manual:clean(formData.get("owners_manual"))||"unknown",service_history_level:clean(formData.get("service_history_level"))||"unknown"};
 const equipment=list(clean(formData.get("equipment"))).map((name,sort_order)=>({listing_id:listingId,name,sort_order}));
 const included=list(clean(formData.get("included"))).map((line,sort_order)=>{const [name,description]=line.split("|").map(x=>x.trim());return{listing_id:listingId,name,description:description||null,sort_order}});
 const modCategories=new Set(["engine","suspension","wheels","brakes","exhaust","body","interior","electronics","drivetrain","other"]);
 const modifications=list(clean(formData.get("modifications"))).map((line,sort_order)=>{const [raw,name,description]=line.split("|").map(x=>x.trim());return{listing_id:listingId,category:modCategories.has(raw)?raw:"other",name,description:description||null,sort_order}});
 const flawCategories=new Set(["exterior","interior","mechanical","electrical","cosmetic","other"]);
 const flaws=list(clean(formData.get("flaws"))).map((line,sort_order)=>{const [raw,title,description,photo]=line.split("|").map(x=>x.trim());return{listing_id:listingId,category:flawCategories.has(raw)?raw:"other",title,description,photo_id:photo||null,sort_order}});
 const services=list(clean(formData.get("services"))).map((line,sort_order)=>{const [date,km,description,document]=line.split("|").map(x=>x.trim());return{listing_id:listingId,service_date:date||null,mileage_km:km||null,description,document_available:document==="yes",sort_order}});
 const videoTypes=new Set(["walkaround","cold_start","engine_running","driving","exhaust","interior","other"]);
 const videos=list(clean(formData.get("videos"))).map((line,sort_order)=>{const [raw,url]=line.split("|").map(x=>x.trim());return{listing_id:listingId,type:videoTypes.has(raw)?raw:"other",external_url:url,sort_order,status:"ready"}});
 let parsedServices=services,parsedFlaws=flaws,parsedMods=modifications;
 try { if(formData.has("services_json"))parsedServices=JSON.parse(clean(formData.get("services_json"))); if(formData.has("flaws_json"))parsedFlaws=JSON.parse(clean(formData.get("flaws_json"))); if(formData.has("modifications_json"))parsedMods=JSON.parse(clean(formData.get("modifications_json"))); } catch {redirect(`/cuenta/anuncios/${listingId}/editar?rich=error`);}
 const flags={...(formData.has("has_known_issues")?{has_known_issues:clean(formData.get("has_known_issues"))===""?null:clean(formData.get("has_known_issues"))==="true"}:{}),...(formData.has("has_modifications")?{has_modifications:clean(formData.get("has_modifications"))===""?null:clean(formData.get("has_modifications"))==="true"}:{})};
 const topics=Object.fromEntries(["ownership_history","sale_reason","usage_history"].filter(k=>formData.has(k)).map(k=>[k,clean(formData.get(k))||null]));
 const payload={...flags,...topics,...(formData.has("insurance_coverage")?{insurance_coverage:clean(formData.get("insurance_coverage"))||null}:{}),listing_ownership_details:[ownership],listing_documentation:[documentation],listing_equipment:equipment,listing_included_items:included,listing_modifications:parsedMods,listing_flaws:parsedFlaws,listing_service_records:parsedServices,listing_videos:videos};
 const {error}=await supabase.rpc("save_listing_rich",{target_listing_id:listingId,payload});
 if(error)redirect(`/cuenta/anuncios/${listingId}/editar?rich=error`);
 revalidatePath(`/cuenta/anuncios/${listingId}/editar`);revalidatePath(`/cuenta/anuncios/${listingId}/vista-previa`);redirect(`/cuenta/anuncios/${listingId}/editar?rich=saved`);
}
