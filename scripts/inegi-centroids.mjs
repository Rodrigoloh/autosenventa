import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [input, output] = process.argv.slice(2);
if (!input || !output) throw Error("Uso: node scripts/inegi-centroids.mjs <directorio con geometrías> <archivo SQL>");
const stateResults = JSON.parse(readFileSync(join(input,"states.json"),"utf8"));
const states = new Map(stateResults.datos.map(({cvegeo,nomgeo}) => [cvegeo,nomgeo]));
if(states.size!==32)throw Error("El catálogo debe cubrir las 32 entidades");

const rad = Math.PI/180;
// Cylindrical equal-area projection preserves the area weights of the disjoint polygons.
const project = ([lon,lat]) => [lon*rad,Math.sin(lat*rad)];
function ringCenter(ring) {
  const points=ring.map(project);
  const [x0,y0]=points[0];
  let twiceArea=0, xSum=0, ySum=0;
  for(let i=0;i<points.length;i++){
    const [nextX,nextY]=points[(i+1)%points.length];
    const [x,y]=points[i];
    const cross=(x-x0)*(nextY-y0)-(nextX-x0)*(y-y0);
    twiceArea+=cross;
    xSum+=((x-x0)+(nextX-x0))*cross;
    ySum+=((y-y0)+(nextY-y0))*cross;
  }
  return twiceArea ? [Math.abs(twiceArea),x0+xSum/(3*twiceArea),y0+ySum/(3*twiceArea)] : [0,0,0];
}
function center(geometry) {
  if(!["Polygon","MultiPolygon"].includes(geometry.type))throw Error("Geometría municipal inesperada");
  const polygons=geometry.type==="Polygon"?[geometry.coordinates]:geometry.coordinates;
  let total=0, xSum=0, ySum=0;
  for(const polygon of polygons){
    for(const [index,ring] of polygon.entries()){
      const [area,x,y]=ringCenter(ring);
      const weight=index===0?area:-area;
      total+=weight; xSum+=x*weight; ySum+=y*weight;
    }
  }
  if(!(total>0))throw Error("Municipio con superficie nula");
  const result=[xSum/total/rad,Math.asin(ySum/total)/rad];
  if(!result.every(Number.isFinite)||result[0]>=-80||result[0]<=-125||result[1]<=10||result[1]>=35)throw Error("Centroide fuera de México");
  return result.map(value=>value.toFixed(7));
}
const quote = (value) => "'" + value.replaceAll("'","''") + "'";
const rows = new Map();
for(const [state,name] of states) {
  const {features} = JSON.parse(readFileSync(join(input,state+".geojson"),"utf8"));
  if(!features.length)throw Error("Entidad sin geometrías: "+state);
  for(const feature of features) {
    const {cvegeo,nomgeo,cve_ent}=feature.properties;
    if(!/^\d{5}$/.test(cvegeo)||!cvegeo.startsWith(state)||cve_ent!==state||!nomgeo||rows.has(cvegeo))throw Error("Clave municipal inesperada: "+cvegeo);
    const [lon,lat]=center(feature.geometry);
    rows.set(cvegeo,[quote(cvegeo),quote(nomgeo),quote(name),`extensions.st_setsrid(extensions.st_makepoint(${lon},${lat}),4326)`]);
  }
}
if(rows.size<2400)throw Error("El catálogo nacional está incompleto");
const values=[...rows.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,fields])=>"  ("+fields.join(",")+")");
writeFileSync(output,[
  "begin;",
  "-- INEGI, Marco Geoestadístico, servicio vectorial wscatgeo v2 consultado el 2026-12-04.",
  "-- Centroides de área calculados en proyección cilíndrica equivalente; se conservaron las 32 entidades.",
  "-- Fuente: https://www.inegi.org.mx/servicios/catalogounico/",
  "insert into marketplace_geo.municipalities(id,name,state,center) values",
  values.join(",\n")+";",
  "",
  "lock table public.listings in share row exclusive mode;",
  "update public.listings l",
  "set municipality_id=marketplace_geo.lookup(l.city,l.state_region)",
  "where l.municipality_id is null and marketplace_geo.lookup(l.city,l.state_region) is not null;",
  "",
  "create trigger marketplace_location_normalized before insert or update of city,state_region,municipality_id on public.listings",
  "for each row execute function marketplace_geo.normalize_listing();",
  "commit;",
  "",
].join("\n"));
console.log(rows.size+" municipios y alcaldías");
