import test from 'node:test';
import assert from 'node:assert/strict';
import {draftCompleteness,emptyPublishDraft} from '../src/lib/br28-draft';
import {listingDraftFromFormData} from '../src/lib/listing-validation';
test('BR31 extra views award exactly two points while the default weights sum to 100',()=>{
 const draft=emptyPublishDraft();
 const one=draftCompleteness(draft,{photoCount:6,shots:['trasera34']});
 const both=draftCompleteness(draft,{photoCount:6,shots:['trasera34','cajuela']});
 assert.equal(both.score-one.score,2);
 assert.equal(both.breakdown.reduce((n,x)=>n+x.points,0),100);
 assert.equal(both.breakdown.find(x=>x.key==='photos')?.earned,0);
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
