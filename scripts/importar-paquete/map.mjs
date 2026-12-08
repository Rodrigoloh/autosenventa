const shots = ['frente', 'frente34', 'trasera', 'trasera34', 'lateral_izq', 'lateral_der', 'asientos_del', 'asientos_tras', 'tablero', 'motor', 'cajuela', 'rines', 'llantas', 'abajo', 'detalle', 'defecto', 'otra'];
const categories = {Motor:'engine','Suspensión':'suspension','Rines y llantas':'wheels',Frenos:'brakes',Escape:'exhaust','Carrocería':'body',Interior:'interior','Electrónica':'electronics','Tren motriz':'drivetrain',Otro:'other'};
export function mapPackage(f) {
  if (f.version !== 'drvn-preparador-1' || f.consentimiento?.autorizado !== true) throw Error('Versión o consentimiento inválido.');
  const unmapped = [];
  function extra(obj, allowed, prefix='') { for (const k of Object.keys(obj ?? {})) if (!allowed.includes(k)) unmapped.push(prefix+k); }
  extra(f,['version','consentimiento','auto','historia','servicios','problemas','modificaciones','mods','situacion_legal','fotos','capture_meta']);
  const listing = {status:'draft'}, documentation = {};
  const auto = {...f.auto, ...f.situacion_legal};
  const names = {velocidades:'transmission_speeds',marca:'brand_text',modelo:'model_text',version:'variant',anio:'year',km:'mileage_km',precio:'price_mxn',ciudad:'city',estado:'state_region',emplacado:'registration_region',colorExt:'exterior_color',colorInt:'interior_color',transmision:'transmission',traccion:'drivetrain',carroceria:'body_style',factura:'document_type',origen:'legal_origin',tenencias:'taxes_current'};
  const enums = {transmision:{manual:'Manual',automatica:'Automática'},traccion:{trasera:'Trasera',delantera:'Delantera',integral:'Integral','4x4':'4x4'},carroceria:{Wagon:'Vagoneta','Coupé':'Coupé','Sedán':'Sedán',Convertible:'Convertible',Hatchback:'Hatchback',SUV:'SUV',Pickup:'Pickup'},factura:{original:'original_invoice',refactura:'refactura'},origen:{nacional:'national',importado_legalizado:'legalized_import',regularizado:'regularized'},tenencias:{si:'yes',no:'no'}};
  for (const [k,wrapped] of Object.entries(auto)) {
    if(k==='unidad') continue;
    let v=wrapped?.v ?? wrapped;
    if (wrapped && typeof wrapped==='object' && 'v' in wrapped) v=wrapped.v;
    if (v==null || v==='') continue;
    if (k==='velocidades') { if (!/^(?:[3-9]|10)$/.test(String(v))) throw Error('Velocidades debe estar entre 3 y 10.'); v=Number(v); }
    if (!Object.hasOwn(names,k) || (enums[k] && !Object.hasOwn(enums[k],v))) {unmapped.push('auto.'+k);continue;}
    const target=['factura','origen','emplacado','tenencias'].includes(k)?documentation:listing;
    target[names[k]]=enums[k]?.[v] ?? v;
  }
  const unit=auto.unidad?.v ?? auto.unidad;
  if(listing.mileage_km!=null && unit) {if(['mi','millas'].includes(unit)) listing.mileage_km=Math.round(listing.mileage_km*1.609344); else if(unit!=='km') throw Error('Unidad desconocida.');}
  if(f.historia!=null) listing.owner_description=f.historia;
  const children={listing_capture_meta:f.capture_meta==null?[]:[{capture_meta:f.capture_meta}],listing_documentation:Object.keys(documentation).length?[documentation]:[],listing_service_records:[],listing_flaws:[],listing_modifications:[]};
  for (const [i,s] of (f.servicios??[]).entries()) {
    extra(s,['fecha','odometro','descripcion','comprobante'],'servicios.'+i+'.');
    if(!s.descripcion?.trim()) throw Error('Servicio sin descripción.');
    children.listing_service_records.push({service_date:s.fecha??null,mileage_km:s.odometro??null,description:s.descripcion,document_available:s.comprobante===true,sort_order:i});
  }
  for(const [name,flag,table,title] of [['problemas','has_known_issues','listing_flaws','title'],['modificaciones','has_modifications','listing_modifications','name']]){
    const group=f[name]??(name==='modificaciones'?f.mods:null);
    listing[flag]=group?.tiene??null;
    if(listing[flag]!==null && typeof listing[flag]!=='boolean') throw Error('Respuesta sí/no inválida.');
    for(const [i,item] of (group?.items??[]).entries()){
      if(group.tiene===false || !item.descripcion?.trim()) throw Error('Fila incompatible con la declaración.');
      extra(item,['tipo','descripcion'],name+'.'+i+'.');
      if(!Object.hasOwn(categories,item.tipo)) unmapped.push(name+'.'+i+'.tipo');
      children[table].push({[title]:item.tipo||'Otro',category:categories[item.tipo]??'other',description:item.descripcion,sort_order:i});
    }
  }
  const photos=(f.fotos??[]).map((p,i)=>{extra(p,['archivo','shot','portada','orden'],'fotos.'+i+'.'); if(typeof p.archivo!=='string'||(p.shot!=null&&!shots.includes(p.shot)))throw Error('Foto inválida.');return {file:p.archivo,shot:p.shot??null,order:p.orden??i,cover:p.portada===true};}).sort((a,b)=>a.order-b.order);
  if(photos.length>20 || photos.some(p=>!Number.isSafeInteger(p.order)||p.order<0) || new Set(photos.map(p=>p.order)).size!==photos.length || photos.filter(p=>p.cover).length>1) throw Error('Orden, portada o número de fotos inválido.');
  if(photos.length&&!photos.some(p=>p.cover)) (photos.find(p=>p.shot==='frente34')??photos[0]).cover=true;
  return {listing,children,photos,unmapped};
}
