import {readFile,stat} from 'node:fs/promises';
import {parseArgs,parseEnv} from 'node:util';
import {randomUUID} from 'node:crypto';
import {unzipSync,strFromU8} from 'fflate';
import sharp from 'sharp';
import {createClient} from '@supabase/supabase-js';
import {mapPackage} from './map.mjs';

async function main(){
 const {values:o}=parseArgs({options:{zip:{type:'string'},usuario:{type:'string'},env:{type:'string'},'dry-run':{type:'boolean'}}});
 if(!o.zip||!/^@[a-z0-9_]+$/.test(o.usuario??'')||!['local','staging'].includes(o.env)) throw Error('Uso: pnpm importar-paquete --zip ruta --usuario @username --env local|staging [--dry-run]');
 const env=parseEnv(await readFile('.env.local','utf8').catch(err=>{if(err.code==='ENOENT')return '';throw err;}));
 for(const k of ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY']) if(!env[k]) throw Error('Agrega '+k+' a .env.local.');
 const url=new URL(env.SUPABASE_URL), local=['127.0.0.1','localhost','[::1]'].includes(url.hostname);
 if(o.env==='local'?!local:(local||url.protocol!=='https:'||url.hostname!==env.SUPABASE_STAGING_PROJECT_REF+'.supabase.co')) throw Error('El destino no corresponde al entorno. En staging configura SUPABASE_STAGING_PROJECT_REF.');
 if((await stat(o.zip)).size>64*1024*1024) throw Error('ZIP mayor de 64 MiB.');
 let total=0;
 const files=unzipSync(await readFile(o.zip),{filter(entry){total+=entry.originalSize;if(total>128*1024*1024||entry.originalSize>16*1024*1024)throw Error('Paquete demasiado grande.');return true;}});
 if(!files['ficha.json'])throw Error('Falta ficha.json.');
 const plan=mapPackage(JSON.parse(strFromU8(files['ficha.json'])));
 const client=createClient(url.origin,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const owner=await client.from('profiles').select('id').eq('username',o.usuario.slice(1)).maybeSingle();
 if(owner.error)throw Error('No se pudo consultar el usuario.');if(!owner.data) throw Error('El usuario no existe.');
 const images=[];
 for(const p of plan.photos){
   if(!Object.hasOwn(files,p.file))throw Error('Foto ausente del ZIP.');
   const result=await sharp(files[p.file],{limitInputPixels:40000000}).rotate().resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true}).webp().toBuffer({resolveWithObject:true});
   images.push(result);
 }
 console.log(JSON.stringify({entorno:o.env,usuario:o.usuario,modo:o['dry-run']?'dry-run':'importar',estado:'draft',fotos:images.length,servicios:plan.children.listing_service_records.length,sin_mapeo:plan.unmapped}));
 if(o['dry-run'])return;
 const listingId=randomUUID(), paths=[];
 const checked=async op=>{const result=await op;if(result.error)throw Error('Falló una operación del importador ('+(result.error.code??'storage')+').');};
 await checked(client.from('listings').insert({...plan.listing,id:listingId,owner_id:owner.data.id}));
 try{
  for(const [table,rows] of Object.entries(plan.children)) if(rows.length) await checked(client.from(table).insert(rows.map(x=>({...x,listing_id:listingId}))));
  for(const [i,p] of plan.photos.entries()){
   const path=listingId+'/'+randomUUID()+'.webp', image=images[i];
   paths.push(path);await checked(client.storage.from('listing-media').upload(path,image.data,{contentType:'image/webp'}));
   await checked(client.from('listing_media').insert({listing_id:listingId,storage_path:path,uploaded_by:owner.data.id,media_type:'image',mime_type:'image/webp',width:image.info.width,height:image.info.height,file_size_bytes:image.data.length,sort_order:i,is_cover:p.cover,shot:p.shot}));
  }
 }catch(err){
  if(paths.length)await checked(client.storage.from('listing-media').remove(paths));
  await checked(client.from('listings').delete().eq('id',listingId));throw err;
 }
 console.log('Borrador creado: '+listingId);
}
main().catch(err=>{console.error(err.message);process.exitCode=1;});
