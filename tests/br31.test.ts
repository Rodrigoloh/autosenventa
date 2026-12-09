import test from 'node:test';
import assert from 'node:assert/strict';
import {draftCompleteness,emptyPublishDraft} from '../src/lib/br28-draft';
import {listingDraftFromFormData} from '../src/lib/listing-validation';
test('BR32 recommended views award exactly two points while the default weights sum to 100',()=>{
 const draft=emptyPublishDraft();
 const key=['frente34','trasera34','lateral_izq','asientos_del','tablero','motor'];
 const one=draftCompleteness(draft,{photoCount:9,shots:[...key,'frente','cajuela','rines']});
 const both=draftCompleteness(draft,{photoCount:10,shots:[...key,'frente','cajuela','rines','abajo']});
 assert.equal(both.score-one.score,2);
 // BR-33: base 100 más el bonus de video subido (4); el puntaje se topa en 100.
 assert.equal(both.breakdown.reduce((n,x)=>n+x.points,0),104);
 assert.equal(both.breakdown.find(x=>x.key==='photos')?.earned,8);
});
test('BR31 enum inputs reject invalid values and omitted fields remain omitted',()=>{
 const form=new FormData();
 const base=listingDraftFromFormData(form);
 assert.equal(base.success,true);
 if(base.success)assert.equal(base.data.seat_material,undefined);
 form.set('seat_material','piel_alcantara');form.set('insurance_coverage','amplia');
 assert.equal(listingDraftFromFormData(form).success,true);
 form.set('insurance_coverage','invalid');
 assert.equal(listingDraftFromFormData(form).success,false);
});
