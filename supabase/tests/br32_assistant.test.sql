begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_user_meta_data) values
 ('e3200000-0000-4000-8000-000000000001','authenticated','authenticated','br32owner@example.test','x',now(),'{"username":"br32owner"}'),
 ('e3200000-0000-4000-8000-000000000002','authenticated','authenticated','br32other@example.test','x',now(),'{"username":"br32other"}'),
 ('e3200000-0000-4000-8000-000000000003','authenticated','authenticated','br32admin@example.test','x',now(),'{"username":"br32admin"}');
select set_config('app.role_change','allowed',true);
update public.profiles set role='admin' where id='e3200000-0000-4000-8000-000000000003';
select set_config('app.role_change','',true);
insert into public.listings(id,owner_id,title) values
 ('e3210000-0000-4000-8000-000000000001','e3200000-0000-4000-8000-000000000001','BR32 draft'),
 ('e3210000-0000-4000-8000-000000000002','e3200000-0000-4000-8000-000000000002','Other draft');
insert into storage.objects(bucket_id,name) select 'listing-media','e3210000-0000-4000-8000-000000000001/'||('e3220000-0000-4000-8000-'||lpad(i::text,12,'0'))||'.jpg' from generate_series(1,10) i;
insert into public.listing_media(id,listing_id,storage_path,media_type,mime_type,file_size_bytes,width,height,uploaded_by,sort_order,is_cover,shot)
select ('e3220000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'e3210000-0000-4000-8000-000000000001',
 'e3210000-0000-4000-8000-000000000001/'||('e3220000-0000-4000-8000-'||lpad(i::text,12,'0'))||'.jpg','image','image/jpeg',100,1600,1200,
 'e3200000-0000-4000-8000-000000000001',i-1,i=1,(array['frente34','trasera34','lateral_izq','asientos_del','tablero','motor',null,null,null,null])[i]::public.listing_photo_shot
from generate_series(1,10) i;
select is((select array_agg(x::text order by x::text) from unnest(enum_range(null::public.listing_photo_shot)) x),
 (select array_agg(x order by x) from unnest(array['frente','frente34','trasera','trasera34','lateral_izq','lateral_der','asientos_del','asientos_tras','tablero','motor','cajuela','rines','llantas','abajo','detalle','defecto','otra']) x),'exact 17 photo labels; obsolete names gone');
select ok((select key_complete from listing_quality_private.photo_coverage('e3210000-0000-4000-8000-000000000001')),'six key shots recognized');
select is((select (x->>'earned')::int from jsonb_array_elements(listing_quality_private.completeness('e3210000-0000-4000-8000-000000000001')->'breakdown') x where x->>'key'='photos'),8,'key photos earn eight');
update public.listing_media set shot='lateral_der' where sort_order=2 and listing_id='e3210000-0000-4000-8000-000000000001';
select ok((select key_complete from listing_quality_private.photo_coverage('e3210000-0000-4000-8000-000000000001')),'either lateral satisfies key group');
update public.listing_media set shot=(array['frente','trasera','cajuela'])[sort_order-5]::public.listing_photo_shot where listing_id='e3210000-0000-4000-8000-000000000001' and sort_order between 6 and 8;
select is((select (x->>'earned')::int from jsonb_array_elements(listing_quality_private.completeness('e3210000-0000-4000-8000-000000000001')->'breakdown') x where x->>'key'='extraShots'),0,'three recommended shots earn no bonus');
update public.listing_media set shot='lateral_izq' where listing_id='e3210000-0000-4000-8000-000000000001' and sort_order=9;
select is((select recommended_count from listing_quality_private.photo_coverage('e3210000-0000-4000-8000-000000000001')),4,'opposite lateral counts once as recommended');
select is((select sum((x->>'earned')::int)::int from jsonb_array_elements(listing_quality_private.completeness('e3210000-0000-4000-8000-000000000001')->'breakdown') x where x->>'key' in ('photos','extraShots')),10,'six keys and four recommended earn ten');
update public.listing_media set shot='frente' where listing_id='e3210000-0000-4000-8000-000000000001' and sort_order=0;
select is((select sum((x->>'earned')::int)::int from jsonb_array_elements(listing_quality_private.completeness('e3210000-0000-4000-8000-000000000001')->'breakdown') x where x->>'key' in ('photos','extraShots')),0,'missing key shot removes both awards; duplicates do not count');
update public.listing_media set shot='frente34' where listing_id='e3210000-0000-4000-8000-000000000001' and sort_order=0;
insert into public.listing_flaws(id,listing_id,category,title,description) values('e3230000-0000-4000-8000-000000000001','e3210000-0000-4000-8000-000000000001','cosmetic','Scratch','Small scratch');
insert into public.listing_modifications(id,listing_id,category,name) values('e3240000-0000-4000-8000-000000000001','e3210000-0000-4000-8000-000000000001','engine','Intake');
set local role authenticated;
select set_config('request.jwt.claim.sub','e3200000-0000-4000-8000-000000000001',true);
select lives_ok($$insert into public.listing_ownership_details(listing_id,originality_status) values('e3210000-0000-4000-8000-000000000001','restomod')$$,'restomod accepted');
select lives_ok($$select public.set_listing_detail_photos('e3210000-0000-4000-8000-000000000001','flaw','e3230000-0000-4000-8000-000000000001',array['e3220000-0000-4000-8000-000000000001','e3220000-0000-4000-8000-000000000002','e3220000-0000-4000-8000-000000000003','e3220000-0000-4000-8000-000000000004']::uuid[])$$,'four photos attach to flaw');
select throws_ok($$select public.set_listing_detail_photos('e3210000-0000-4000-8000-000000000001','flaw','e3230000-0000-4000-8000-000000000001',array(select id from public.listing_media where listing_id='e3210000-0000-4000-8000-000000000001' order by id limit 5))$$,'P0001','Invalid detail photos','fifth photo rejected');
select throws_ok($$select public.set_listing_detail_photos('e3210000-0000-4000-8000-000000000001','flaw','e3230000-0000-4000-8000-000000000001',array['e3220000-0000-4000-8000-000000000001','e3220000-0000-4000-8000-000000000001']::uuid[])$$,'P0001','Invalid detail photos','duplicate rejected');
select throws_ok($$select public.set_listing_detail_photos('e3210000-0000-4000-8000-000000000001','flaw','e3230000-0000-4000-8000-000000000001',array['e3220000-0000-4000-8000-000000000099']::uuid[])$$,'P0001','Photo not available','foreign or absent media rejected');
select public.set_listing_detail_photos('e3210000-0000-4000-8000-000000000001','flaw','e3230000-0000-4000-8000-000000000001',array['e3220000-0000-4000-8000-000000000002','e3220000-0000-4000-8000-000000000001']::uuid[]);
select is((select array_agg(media_id order by sort_order) from public.listing_detail_photos where flaw_id='e3230000-0000-4000-8000-000000000001'),array['e3220000-0000-4000-8000-000000000002','e3220000-0000-4000-8000-000000000001']::uuid[],'reorder and removal atomic');
select public.set_listing_detail_photos('e3210000-0000-4000-8000-000000000001','modification','e3240000-0000-4000-8000-000000000001',array['e3220000-0000-4000-8000-000000000003']::uuid[]);
select throws_ok($$delete from public.listing_detail_photos$$,'42501',null,'direct writes cannot bypass max/order validation');
create temporary table br32_payload as select jsonb_build_object('listing_ownership_details',jsonb_build_array(to_jsonb(o)),
 'listing_documentation','[]'::jsonb,'listing_equipment','[]'::jsonb,'listing_modifications',(select jsonb_agg(to_jsonb(m)) from public.listing_modifications m where listing_id=o.listing_id),
 'listing_flaws',(select jsonb_agg(to_jsonb(f)-'photo_id') from public.listing_flaws f where listing_id=o.listing_id),
 'listing_service_records','[]'::jsonb,'listing_included_items','[]'::jsonb,'listing_videos','[]'::jsonb,
 'ownership_history','How it arrived','sale_reason','Moving','usage_history','Weekend driving') payload from public.listing_ownership_details o where listing_id='e3210000-0000-4000-8000-000000000001';
select lives_ok($$select public.save_listing_rich('e3210000-0000-4000-8000-000000000001',payload) from br32_payload$$,'rich save preserves detail identities and photo links');
select is((select count(*) from public.listing_detail_photos where listing_id='e3210000-0000-4000-8000-000000000001'),3::bigint,'three links survive rich edit');
select is((select array[ownership_history,sale_reason,usage_history] from public.listings where id='e3210000-0000-4000-8000-000000000001'),array['How it arrived','Moving','Weekend driving'],'three independent topic fields persisted');
select public.save_listing_rich('e3210000-0000-4000-8000-000000000001',(payload-'ownership_history'-'sale_reason')||'{"usage_history":null}'::jsonb) from br32_payload;
select is((select array[ownership_history,sale_reason,usage_history] from public.listings where id='e3210000-0000-4000-8000-000000000001'),array['How it arrived','Moving',null]::text[],'omitted topics preserved and null clears');
select throws_ok($$select public.save_listing_rich('e3210000-0000-4000-8000-000000000001',payload||jsonb_build_object('usage_history',repeat('X',5001))) from br32_payload$$,'23514',null,'usage limit enforced transactionally');
select set_config('request.jwt.claim.sub','e3200000-0000-4000-8000-000000000002',true);
select throws_ok($$select public.set_listing_detail_photos('e3210000-0000-4000-8000-000000000001','flaw','e3230000-0000-4000-8000-000000000001','{}'::uuid[])$$,'P0001','Listing not editable','other owner cannot change links');
select is((select count(*) from public.listing_detail_photos where listing_id='e3210000-0000-4000-8000-000000000001'),0::bigint,'other owner cannot read draft links');
reset role;
select set_config('request.jwt.claim.sub','e3200000-0000-4000-8000-000000000003',true);
select set_config('app.status_transition','allowed',true);
update public.listings set status='published' where id='e3210000-0000-4000-8000-000000000001';
select set_config('app.status_transition','',true);
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select is((public.get_public_listing_rich('e3210000-0000-4000-8000-000000000001')->'flaws'->0->'photo_ids')::text,'["e3220000-0000-4000-8000-000000000002", "e3220000-0000-4000-8000-000000000001"]','ordered flaw photos public through projection');
select is(jsonb_array_length(public.get_public_listing_rich('e3210000-0000-4000-8000-000000000001')->'modifications'->0->'photo_ids'),1,'modification photos public');
select is((select count(*) from public.listing_detail_photos where listing_id='e3210000-0000-4000-8000-000000000001'),3::bigint,'public link table readable without session');
select ok(not has_function_privilege('anon','public.set_listing_detail_photos(uuid,text,uuid,uuid[])','EXECUTE'),'anon cannot mutate links');
reset role;
select set_config('request.jwt.claim.sub','e3200000-0000-4000-8000-000000000003',true);
delete from public.listing_media where id='e3220000-0000-4000-8000-000000000002';
select is((select count(*) from public.listing_detail_photos where flaw_id='e3230000-0000-4000-8000-000000000001'),1::bigint,'deleting gallery media cascades its link');
select * from finish();
rollback;
