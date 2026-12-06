import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
export const runtime="nodejs";
const bucket="service-receipts", max=4*1024*1024;
async function cleanup(path:string){
 const admin=createAdminClient();
 await admin.from("listing_service_receipt_cleanup").upsert({storage_path:path});
 const removed=await admin.storage.from(bucket).remove([path]);
 if(!removed.error)await admin.from("listing_service_receipt_cleanup").delete().eq("storage_path",path);
}
const response=(status:number,error:string)=>NextResponse.json({ok:false,error},{status,headers:{"Cache-Control":"private, no-store"}});
async function access(id:string,write:boolean){
 if(!z.uuid().safeParse(id).success)return null;
 const client=await createClient();const {data:{user}}=await client.auth.getUser();if(!user)return null;
 const {data:service}=await client.from("listing_service_records").select("listing_id").eq("id",id).maybeSingle();if(!service)return null;
 const {data:listing}=await client.from("listings").select("id,owner_id,status,deletion_started_at").eq("id",service.listing_id).maybeSingle();
 const {data:profile}=await client.from("profiles").select("role").eq("id",user.id).maybeSingle();
 if(!listing||listing.deletion_started_at)return null;
 if(write ? listing.owner_id!==user.id||!["draft","changes_requested"].includes(listing.status) : listing.owner_id!==user.id&&!["staff","admin"].includes(profile?.role??""))return null;
 return {actor:user.id,listingId:listing.id};
}
export async function GET(_request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;if(!await access(id,false))return response(404,"NOT_FOUND");
 const admin=createAdminClient();const {data:receipt}=await admin.from("listing_service_receipts").select("storage_path,mime_type").eq("service_id",id).maybeSingle();if(!receipt)return response(404,"NOT_FOUND");
 const {data,error}=await admin.storage.from(bucket).download(receipt.storage_path);if(error||!data||!await access(id,false))return response(404,"NOT_FOUND");
 return new NextResponse(data,{headers:{"Content-Type":receipt.mime_type,"Content-Disposition":`attachment; filename="comprobante.${receipt.mime_type==='application/pdf'?'pdf':'webp'}"`,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"sandbox"}});
}
export async function PUT(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 if(request.headers.get("origin")!==request.nextUrl.origin)return response(403,"FORBIDDEN");
 const {id}=await params;const actor=await access(id,true);if(!actor)return response(404,"NOT_FOUND");
 const reader=request.body?.getReader();if(!reader)return response(400,"INVALID");const chunks:Uint8Array[]=[];let size=0;
 for(;;){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>max){await reader.cancel();return response(413,"TOO_LARGE");}chunks.push(part.value);}
 let bytes=Buffer.concat(chunks);let mime="image/webp";
 try{
  if(bytes.subarray(0,5).toString()==="%PDF-"){
   // Private downloads only; reject active PDF content and malformed/truncated files.
   const pdf=bytes.toString("latin1");if(!/%%EOF\s*$/.test(pdf)||/\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction)\b/i.test(pdf))return response(400,"INVALID");mime="application/pdf";
  }else{const input=sharp(bytes,{limitInputPixels:25_000_000});const meta=await input.metadata();if(!["jpeg","png","webp"].includes(meta.format??""))return response(400,"INVALID");bytes=await input.rotate().webp().toBuffer();}
 }catch{return response(400,"INVALID");}
 if(!bytes.length||bytes.length>max)return response(413,"TOO_LARGE");
 const admin=createAdminClient(),storage=admin.storage.from(bucket),path=`${actor.listingId}/${id}/${crypto.randomUUID()}`;
 const uploaded=await storage.upload(path,bytes,{contentType:mime,upsert:false});if(uploaded.error)return response(500,"UNKNOWN");
 const changed=await admin.rpc("set_service_receipt",{target_service:id,target_actor:actor.actor,target_path:path,target_mime:mime,target_size:bytes.length});
 if(changed.error){await cleanup(path);return response(409,"CONFLICT");}
 if(changed.data)await cleanup(changed.data);
 return NextResponse.json({ok:true},{headers:{"Cache-Control":"private, no-store"}});
}
export async function DELETE(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 if(request.headers.get("origin")!==request.nextUrl.origin)return response(403,"FORBIDDEN");
 const {id}=await params;const actor=await access(id,true);if(!actor)return response(404,"NOT_FOUND");
 const admin=createAdminClient();const changed=await admin.rpc("set_service_receipt",{target_service:id,target_actor:actor.actor,target_path:null,target_mime:null,target_size:null});
 if(changed.error)return response(409,"CONFLICT");if(changed.data)await cleanup(changed.data);
 return NextResponse.json({ok:true},{headers:{"Cache-Control":"private, no-store"}});
}
