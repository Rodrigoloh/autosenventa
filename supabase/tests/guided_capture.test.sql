begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_user_meta_data) values
('e2800000-0000-4000-8000-000000000001','authenticated','authenticated','br28-owner@example.test','x',now(),'{"username":"qualityowner"}'),
('e2800000-0000-4000-8000-000000000002','authenticated','authenticated','br28-other@example.test','x',now(),'{"username":"qualityother"}'),
('e2800000-0000-4000-8000-000000000003','authenticated','authenticated','br28-admin@example.test','x',now(),'{"username":"qualityadmin"}');
select set_config('app.role_change','allowed',true);
update public.profiles set role='admin' where id='e2800000-0000-4000-8000-000000000003';
insert into editorial_private.operator values('e2800000-0000-4000-8000-000000000003');
insert into public.listings(id,owner_id,brand_text,model_text,year,mileage_km,price_mxn,city,state_region,transmission,owner_description,has_known_issues,has_modifications)
values('e2810000-0000-4000-8000-000000000001','e2800000-0000-4000-8000-000000000001','  Mazda  ','mx-5',2020,0,500000,'Guadalajara','Jalisco','Manual',repeat('a',120),false,false);
insert into storage.objects(bucket_id,name) select 'listing-media','e2810000-0000-4000-8000-000000000001/'||gen_random_uuid()||'.jpg' from generate_series(1,6);
insert into public.listing_media(listing_id,storage_path,media_type,mime_type,file_size_bytes,width,height,uploaded_by,sort_order,is_cover)
select 'e2810000-0000-4000-8000-000000000001',name,'image','image/jpeg',100,1600,1200,'e2800000-0000-4000-8000-000000000001',(row_number() over(order by name)-1)::integer,row_number() over(order by name)=1 from storage.objects where name like 'e2810000-0000-4000-8000-000000000001/%';
select ok(not has_table_privilege('anon','public.listing_capture_meta','select'),'metadata table denies anon');
insert into public.listing_capture_meta values ('e2810000-0000-4000-8000-000000000001','{"lector_version":"Tst","campos_detectados":{},"campos_corregidos":[],"tomas_por_camara":1,"tomas_etiquetadas_a_mano":0}');
select throws_ok($test$update public.listing_capture_meta set capture_meta=jsonb_set(capture_meta,'{lector_version}',to_jsonb(repeat('X',8192))) where listing_id='e2810000-0000-4000-8000-000000000001'$test$,'23514',null,'rejects metadata above 8 KB');
set local role authenticated;
select set_config('request.jwt.claim.sub','e2800000-0000-4000-8000-000000000003',true);
select is(public.get_listing_capture_meta('e2810000-0000-4000-8000-000000000001')->>'lector_version','Tst','staff reads private metadata');
select lives_ok($$update public.listing_capture_meta set capture_meta=capture_meta where listing_id='e2810000-0000-4000-8000-000000000001'$$,'staff writes metadata');
select set_config('request.jwt.claim.sub','e2800000-0000-4000-8000-000000000002',true);
select is(public.get_listing_capture_meta('e2810000-0000-4000-8000-000000000001'),null::jsonb,'other user cannot read');
select is((select count(*) from public.listing_capture_meta),0::bigint,'RLS hides metadata from other users');
select throws_ok($$insert into public.listing_capture_meta values('e2810000-0000-4000-8000-000000000001',null)$$,'42501',null,'other user cannot write metadata');
select lives_ok($$select * from public.listings$$,'select star works for authenticated');
select set_config('request.jwt.claim.sub','e2800000-0000-4000-8000-000000000001',true);
select is(public.get_listing_capture_meta('e2810000-0000-4000-8000-000000000001')->>'lector_version','Tst','owner can read');
select lives_ok($$update public.listing_capture_meta set capture_meta=capture_meta where listing_id='e2810000-0000-4000-8000-000000000001'$$,'owner writes metadata');
select public.set_listing_photo_layout('e2810000-0000-4000-8000-000000000001',jsonb_agg(jsonb_build_object('id',id,'shot',(array['frente34','lateral_izq','trasera34','asientos_del','tablero','motor'])[sort_order+1]) order by sort_order desc),(array_agg(id order by sort_order desc))[1]) from public.listing_media where listing_id='e2810000-0000-4000-8000-000000000001';
select is((public.get_listing_completeness('e2810000-0000-4000-8000-000000000001')->>'score')::int,54,'six tagged views add eight gallery points with negative answers credited');
select ok((select is_cover and shot='motor' from public.listing_media where listing_id='e2810000-0000-4000-8000-000000000001' and sort_order=0),'one batch changes order, cover and shot');
select * from finish();rollback;
