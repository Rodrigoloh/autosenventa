"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FLAW_CATEGORY_LABELS, MODIFICATION_CATEGORY_LABELS } from "@/lib/listing-labels";
type Row=Record<string,unknown>;
const field="mt-1 min-h-11 w-full border bg-campo px-3 py-2";
function Receipt({id,exists}:{id:string;exists:boolean}){
 const [message,setMessage]=useState("");const router=useRouter();
 async function change(file?:File){
  if(file&&file.size>4*1024*1024){setMessage("El máximo es 4 MiB.");return;}
  setMessage("Procesando…");const result=await fetch(`/api/account/service-receipt/${id}`,{method:file?"PUT":"DELETE",body:file,headers:file?{"Content-Type":"application/octet-stream"}:undefined});
  setMessage(result.ok?"Comprobante actualizado.":"No se pudo actualizar el comprobante.");if(result.ok)router.refresh();
 }
 return <div className="mt-3"><label>Adjunto privado (PDF, JPEG, PNG o WebP; máximo 4 MiB)<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file)void change(file);}} /></label>{exists?<div><a className="underline" href={`/api/account/service-receipt/${id}`}>Descargar comprobante privado</a><button type="button" className="ml-4 underline" onClick={()=>void change()}>Quitar adjunto</button></div>:null}<p role="status">{message}</p></div>;
}
export function StructuredListingFields({data}:{data:Record<string,unknown>}){
 const [services,setServices]=useState<Row[]>((data.serviceRecords??[]) as Row[]);
 const [flaws,setFlaws]=useState<Row[]>((data.flaws??[]) as Row[]);
 const [mods,setMods]=useState<Row[]>((data.modifications??[]) as Row[]);
 const [issues,setIssues]=useState(data.has_known_issues==null?"":String(data.has_known_issues));
 const [modified,setModified]=useState(data.has_modifications==null?"":String(data.has_modifications));
 const receipts=(data.receipts??[]) as Array<{service_id:string}>;
 const update=(setter:typeof setServices,index:number,key:string,value:unknown)=>setter(rows=>rows.map((r,i)=>i===index?{...r,[key]:value}:r));
 const input=(rows:Row[],setter:typeof setServices,i:number,key:string,label:string,type="text")=><label>{label}<input className={field} type={type} min={type==="number"?0:undefined} value={String(rows[i][key]??"")} onChange={e=>update(setter,i,key,e.target.value||null)}/></label>;
 const category=(rows:Row[],setter:typeof setServices,i:number,labels:Record<string,string>)=><label>Tipo<select className={field} value={String(rows[i].category??"other")} onChange={e=>update(setter,i,"category",e.target.value)}>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>;
 const question=(label:string,value:string,set:(v:string)=>void,name:string)=><label className="block font-bold">{label} <select className={field} name={name} value={value} onChange={e=>set(e.target.value)}><option value="">Sin responder</option><option value="true">Sí</option><option value="false">No</option></select></label>;
 return <section className="space-y-6 border p-5"><h3 className="text-xl">Servicios, problemas y modificaciones</h3>
 <input type="hidden" name="services_json" value={JSON.stringify(services.map((x,i)=>({...x,sort_order:i})))}/>
 <input type="hidden" name="flaws_json" value={JSON.stringify(flaws.map((x,i)=>({...x,sort_order:i})))}/>
 <input type="hidden" name="modifications_json" value={JSON.stringify(mods.map((x,i)=>({...x,sort_order:i})))}/>
 <h4>Servicios (recomendado)</h4>{services.map((r,i)=><fieldset className="border p-4" key={String(r.id??i)}><legend>Servicio {i+1}</legend><div className="grid gap-3 sm:grid-cols-2">{input(services,setServices,i,"service_date","Fecha","date")}{input(services,setServices,i,"mileage_km","Kilometraje del servicio","number")}{input(services,setServices,i,"description","Descripción del servicio")}<label><input type="checkbox" checked={r.document_available===true} onChange={e=>update(setServices,i,"document_available",e.target.checked)}/> Conservo comprobante</label></div>{r.id?<Receipt id={String(r.id)} exists={receipts.some(x=>x.service_id===r.id)}/>:<p>Guarda el servicio para adjuntar un comprobante privado.</p>}<button type="button" className="underline" onClick={()=>setServices(services.filter((_,n)=>n!==i))}>Quitar servicio {i+1}</button></fieldset>)}<button type="button" className="underline" onClick={()=>setServices([...services,{description:"",document_available:false}])}>Añadir servicio</button>
 {question("¿Problemas conocidos?",issues,setIssues,"has_known_issues")}{flaws.map((r,i)=><fieldset className="border p-4" key={i}><legend>Problema {i+1}</legend>{category(flaws,setFlaws,i,FLAW_CATEGORY_LABELS)}{input(flaws,setFlaws,i,"title","Título del problema")}{input(flaws,setFlaws,i,"description","Descripción del problema")}<button type="button" className="underline" onClick={()=>setFlaws(flaws.filter((_,n)=>n!==i))}>Quitar problema {i+1}</button></fieldset>)}<button type="button" className="underline" onClick={()=>{setIssues("true");setFlaws([...flaws,{category:"other",title:"",description:""}]);}}>Añadir problema</button>
 {question("¿Modificaciones?",modified,setModified,"has_modifications")}{mods.map((r,i)=><fieldset className="border p-4" key={i}><legend>Modificación {i+1}</legend>{category(mods,setMods,i,MODIFICATION_CATEGORY_LABELS)}{input(mods,setMods,i,"name","Nombre de la modificación")}{input(mods,setMods,i,"description","Descripción de la modificación")}<button type="button" className="underline" onClick={()=>setMods(mods.filter((_,n)=>n!==i))}>Quitar modificación {i+1}</button></fieldset>)}<button type="button" className="underline" onClick={()=>{setModified("true");setMods([...mods,{category:"other",name:"",description:""}]);}}>Añadir modificación</button>
 <p>Las respuestas son obligatorias. Si respondes sí, agrega al menos una fila. Si respondes no, quita las filas contradictorias; no se eliminan automáticamente. Para quitar un servicio con adjunto, retira primero el adjunto.</p>
 </section>;
}
