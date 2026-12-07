import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {strFromU8,unzipSync} from 'fflate';
import {mapPackage} from './map.mjs';
const fixture=JSON.parse(strFromU8(unzipSync(readFileSync(new URL('./fixtures/Tst.zip',import.meta.url)))['ficha.json']));
test('Tst conserva propietario por asignar, km cero, toma, portada y declaración legal',()=>{
 const p=mapPackage(fixture);
 assert.equal(p.listing.brand_text,'Tst');assert.equal(p.listing.mileage_km,0);
 assert.equal(p.listing.has_known_issues,false);assert.equal(p.children.listing_documentation[0].legal_origin,'national');
 assert.deepEqual(p.photos,[{file:'fotos/tst.png',shot:'frente',order:0,cover:true}]);
 assert.deepEqual(p.unmapped,[]);assert.equal(p.listing.transmission_speeds,6);assert.throws(()=>mapPackage({...fixture,auto:{velocidades:11}}));assert.equal(p.children.listing_service_records[0].description,'Tst');
});
test('rechaza falta de consentimiento y versiones desconocidas',()=>{
 assert.throws(()=>mapPackage({...fixture,consentimiento:{autorizado:false}}));assert.throws(()=>mapPackage({...fixture,version:'2'}));
});
