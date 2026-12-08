begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
update listing_quality_private.settings set revision=1;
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
select is(public.evaluate_listing_submission_readiness('e2810000-0000-4000-8000-000000000001',true,true,true,true,'2026-07-20-v1'),array[]::text[],'minimal fields allow review without optional fields');
select is((listing_quality_private.completeness('e2810000-0000-4000-8000-000000000001')->>'score')::int,46,'minimum plus complete negative answers earns 46');
update public.listings set owner_description=repeat('a',119) where id='e2810000-0000-4000-8000-000000000001';
select ok('description_too_short'=any(public.evaluate_listing_submission_readiness('e2810000-0000-4000-8000-000000000001',true,true,true,true,'2026-07-20-v1')),'119 chars rejected');
update public.listings set owner_description=repeat('a',120),has_known_issues=true where id='e2810000-0000-4000-8000-000000000001';
select ok('missing_known_issues_statement'=any(public.evaluate_listing_submission_readiness('e2810000-0000-4000-8000-000000000001',true,true,true,true,'2026-07-20-v1')),'yes without defect rejected');
insert into public.listing_flaws(listing_id,category,title,description) values('e2810000-0000-4000-8000-000000000001','exterior','Rayón','Rayón en la puerta derecha');
select ok(not 'missing_known_issues_statement'=any(public.evaluate_listing_submission_readiness('e2810000-0000-4000-8000-000000000001',true,true,true,true,'2026-07-20-v1')),'yes with structured defect accepted');
update public.listings set has_known_issues=false where id='e2810000-0000-4000-8000-000000000001';
select ok('missing_known_issues_statement'=any(public.evaluate_listing_submission_readiness('e2810000-0000-4000-8000-000000000001',true,true,true,true,'2026-07-20-v1')),'contradictory no rejected');
delete from public.listing_flaws where listing_id='e2810000-0000-4000-8000-000000000001';
select ok('missing_attestations'=any(public.evaluate_listing_submission_readiness('e2810000-0000-4000-8000-000000000001',false,true,true,true,'2026-07-20-v1')),'attestations required');
set local role authenticated;
select set_config('request.jwt.claim.sub','e2800000-0000-4000-8000-000000000002',true);
select throws_ok($$select public.get_listing_completeness('e2810000-0000-4000-8000-000000000001')$$,'P0001','NOT_FOUND','another account cannot read draft score');
select set_config('request.jwt.claim.sub','e2800000-0000-4000-8000-000000000001',true);
select is(public.get_listing_readiness('e2810000-0000-4000-8000-000000000001',true)->>'canSubmit','true','recommended fields do not block submission');
do $$
declare did_submit boolean;
begin
  begin
    select success into did_submit from public.submit_listing_for_review(
      'e2810000-0000-4000-8000-000000000001',true,true,true,true,'2026-07-20-v1');
    if did_submit is distinct from true then raise exception '46-point listing did not submit'; end if;
    raise exception using errcode='P3301',message='rollback successful submission fixture';
  exception when sqlstate 'P3301' then null;
  end;
end $$;
select pass('actual submission accepts the 46-point listing');

select is(public.get_listing_readiness('e2810000-0000-4000-8000-000000000001')->>'canSubmit','false','readiness defaults declarations to unaccepted');
select throws_ok($$select public.update_listing_quality_settings('{}',85,'test',1)$$,'P0001','FORBIDDEN','owner cannot change weights');
reset role;
insert into storage.objects(bucket_id,name) select 'listing-media','e2810000-0000-4000-8000-000000000001/'||gen_random_uuid()||'.jpg' from generate_series(1,6);
insert into public.listing_media(listing_id,storage_path,media_type,mime_type,file_size_bytes,width,height,uploaded_by,sort_order,is_cover)
select 'e2810000-0000-4000-8000-000000000001',name,'image','image/jpeg',100,1600,1200,'e2800000-0000-4000-8000-000000000001',5+row_number() over(order by name),false
from storage.objects o where name like 'e2810000-0000-4000-8000-000000000001/%' and not exists(select 1 from listing_media m where m.storage_path=o.name);
update public.listing_media set shot=(array['frente34','lateral_izq','trasera34','asientos_del','tablero','motor'])[sort_order+1]::public.listing_photo_shot where listing_id='e2810000-0000-4000-8000-000000000001' and sort_order<6;
update public.listing_media set shot=(array['frente','trasera','cajuela','llantas'])[sort_order-5]::public.listing_photo_shot where listing_id='e2810000-0000-4000-8000-000000000001' and sort_order in (6,7,8,9);
update public.listings set has_known_issues=true,has_modifications=true where id='e2810000-0000-4000-8000-000000000001';
insert into public.listing_flaws(listing_id,category,title,description) values
 ('e2810000-0000-4000-8000-000000000001','engine','Uno','Primer detalle'),('e2810000-0000-4000-8000-000000000001','brakes','Dos','Segundo detalle');
insert into public.listing_modifications(listing_id,category,name,description) values('e2810000-0000-4000-8000-000000000001','engine','Motor','Cambio documentado');
insert into public.listing_service_records(id,listing_id,service_date,description,document_available) values
('e2820000-0000-4000-8000-000000000001','e2810000-0000-4000-8000-000000000001','2025-01-01','Cambio de aceite',true),
('e2820000-0000-4000-8000-000000000002','e2810000-0000-4000-8000-000000000001','2025-06-01','Cambio de frenos',false);
insert into public.listing_documentation(listing_id,document_type,legal_origin,registration_region,taxes_current,emissions_status,registration_card,insurance_current)
values('e2810000-0000-4000-8000-000000000001','original_invoice','national','Jalisco','no','not_applicable','no','yes');
update public.listings set engine='Eléctrico',drivetrain='Trasera',exterior_color='Rojo',interior_color='Negro' where id='e2810000-0000-4000-8000-000000000001';
select is((listing_quality_private.completeness('e2810000-0000-4000-8000-000000000001')->>'score')::int,100,'complete data without video earns 100');
select is((select sum((v->>'earned')::int)::int from jsonb_array_elements(listing_quality_private.completeness('e2810000-0000-4000-8000-000000000001')->'breakdown') v),100,'breakdown sums to score');
select is((select count(*)::int from public.get_public_listing_scores(array['e2810000-0000-4000-8000-000000000001'::uuid])),0,'draft score never public');
select set_config('app.status_transition','allowed',true);
update public.listings set status='published' where id='e2810000-0000-4000-8000-000000000001';
select is((select brand_id from public.listings where id='e2810000-0000-4000-8000-000000000001'),(select id from public.brands where slug='mazda'),'approval normalizes existing brand instead of duplicating');
select is((select count(*)::int from editorial_private.scores where id='e2810000-0000-4000-8000-000000000001'),1,'complete listing is editorial eligible');
select is((select score from public.get_public_listing_scores(array['e2810000-0000-4000-8000-000000000001'::uuid])),100,'public score equals private score');
select is(public.get_marketplace_catalog('{}','most_complete',1,20)->'ids'->>0,'e2810000-0000-4000-8000-000000000001','most complete ordering happens in SQL');
update public.listings set engine=null,drivetrain=null,exterior_color=null,interior_color=null where id='e2810000-0000-4000-8000-000000000001';
delete from public.listing_videos where listing_id='e2810000-0000-4000-8000-000000000001';
select is((select score::int from editorial_private.scores where id='e2810000-0000-4000-8000-000000000001'),89,'89 is eligible');
update public.listings set has_modifications=null where id='e2810000-0000-4000-8000-000000000001';
select is((select count(*)::int from editorial_private.scores where id='e2810000-0000-4000-8000-000000000001'),0,'83 excluded without stale score');
set local role authenticated;
select set_config('request.jwt.claim.sub','e2800000-0000-4000-8000-000000000003',true);
select throws_ok($$select public.update_listing_quality_settings('{}',85,'test',1)$$,'P0001','INVALID','invalid weights rejected');
select is(public.update_listing_quality_settings(public.get_listing_quality_settings()->'weights',85,'Pesos de prueba',1)->>'revision','2','editorial admin can atomically configure threshold');
select throws_ok($$select public.update_listing_quality_settings(public.get_listing_quality_settings()->'weights',85,'test',1)$$,'P0001','CONFLICT','configuration uses revision conflict detection');
reset role;
select is((select count(*)::int from editorial_private.scores where id='e2810000-0000-4000-8000-000000000001'),0,'83 remains below the fixed editorial threshold');
update public.listing_media set width=1599 where listing_id='e2810000-0000-4000-8000-000000000001' and is_cover;
select is((select count(*)::int from editorial_private.scores where id='e2810000-0000-4000-8000-000000000001'),0,'cover 1599 rejected');
select is((select public from storage.buckets where id='service-receipts'),false,'receipts bucket private');
select ok(not has_table_privilege('anon','public.listing_service_receipts','SELECT'),'anonymous cannot read receipt metadata');
select ok(not has_function_privilege('authenticated','public.set_service_receipt(uuid,uuid,text,text,integer)','EXECUTE'),'receipt commit is server-only');
select * from finish();
rollback;
