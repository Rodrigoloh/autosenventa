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

select set_config('request.jwt.claim.sub','e2800000-0000-4000-8000-000000000001',true);
set local role authenticated;
select lives_ok($test$update public.listings set seat_material='piel_alcantara' where id='e2810000-0000-4000-8000-000000000001'$test$,'seat material accepted');
select throws_ok($test$update public.listings set seat_material='invalid' where id='e2810000-0000-4000-8000-000000000001'$test$,'23514',null,'invalid seat rejected');
select lives_ok($test$select public.set_listing_equipment('e2810000-0000-4000-8000-000000000001',array['ABS','Aire acondicionado'])$test$,'equipment list saved');
select is(public.get_listing_equipment('e2810000-0000-4000-8000-000000000001'),array['ABS','Aire acondicionado'],'equipment round trip');
select throws_ok($test$select public.set_listing_equipment('e2810000-0000-4000-8000-000000000001',array_fill('ABS'::text,array[41]))$test$,'P0001','Invalid equipment','41 entries rejected');
select throws_ok($test$select public.set_listing_equipment('e2810000-0000-4000-8000-000000000001',array[repeat('x',61)])$test$,'P0001','Invalid equipment','61 characters rejected');
reset role;
insert into public.listing_ownership_details(listing_id,known_owner_count,owned_since_year) values('e2810000-0000-4000-8000-000000000001','nose',2020);
insert into public.listing_documentation(listing_id,insurance_current) values('e2810000-0000-4000-8000-000000000001','yes');
update public.listings set insurance_coverage='amplia' where id='e2810000-0000-4000-8000-000000000001';
set constraints all immediate;
select throws_ok($test$update public.listing_documentation set insurance_current='no' where listing_id='e2810000-0000-4000-8000-000000000001'$test$,'P0001','Insurance coverage requires current insurance','cannot remove current insurance with coverage');
update public.listing_media set shot=case sort_order when 0 then 'trasera34'::public.listing_photo_shot when 1 then 'cajuela'::public.listing_photo_shot else null end where listing_id='e2810000-0000-4000-8000-000000000001';
select is((select (x->>'earned')::int from jsonb_array_elements(listing_quality_private.completeness('e2810000-0000-4000-8000-000000000001')->'breakdown') x where x->>'key'='extraShots'),0,'two extras without key shots no longer earn points');
update public.listing_media set shot=null where listing_id='e2810000-0000-4000-8000-000000000001' and shot='cajuela';
select is((select (x->>'earned')::int from jsonb_array_elements(listing_quality_private.completeness('e2810000-0000-4000-8000-000000000001')->'breakdown') x where x->>'key'='extraShots'),0,'one extra earns zero');
set constraints all deferred;
set local role authenticated;
create temporary table rich_payload as select jsonb_build_object(
 'listing_ownership_details','[]'::jsonb,'listing_documentation',(select jsonb_agg(to_jsonb(d)) from public.listing_documentation d where listing_id='e2810000-0000-4000-8000-000000000001'),
 'listing_equipment',jsonb_build_array(jsonb_build_object('name',repeat('L',60),'sort_order',0)),
 'listing_modifications','[]'::jsonb,'listing_flaws','[]'::jsonb,'listing_service_records','[]'::jsonb,
 'listing_included_items','[]'::jsonb,'listing_videos','[]'::jsonb,'insurance_coverage','amplia') payload;
select lives_ok($$select public.save_listing_rich('e2810000-0000-4000-8000-000000000001',payload) from rich_payload$$,'old normalized equipment saves through rich RPC');
select is((select insurance_coverage from public.listings where id='e2810000-0000-4000-8000-000000000001'),'amplia','rich RPC persists coverage');
select public.save_listing_rich('e2810000-0000-4000-8000-000000000001',payload-'insurance_coverage') from rich_payload;
select is((select insurance_coverage from public.listings where id='e2810000-0000-4000-8000-000000000001'),'amplia','omitted coverage preserved while insured');
select public.save_listing_rich('e2810000-0000-4000-8000-000000000001',jsonb_set(payload-'insurance_coverage','{listing_documentation,0,insurance_current}','"no"')) from rich_payload;
select is((select insurance_coverage from public.listings where id='e2810000-0000-4000-8000-000000000001'),null::text,'coverage cleared when insurance ends');
select throws_ok($$select public.save_listing_rich('e2810000-0000-4000-8000-000000000001',jsonb_set(payload,'{listing_equipment}',jsonb_build_array(jsonb_build_object('name',repeat('N',61))))) from rich_payload$$,'P0001','Invalid equipment','new long equipment rejected by rich RPC');
reset role;
select * from finish();rollback;
