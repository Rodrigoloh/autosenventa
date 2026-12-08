begin;
create extension if not exists pgtap with schema extensions;
select plan(18);
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select id,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',username||'@example.test','x',now(),'{}',jsonb_build_object('username',username),now(),now()
from(values
 ('e6000000-0000-4000-8000-000000000001'::uuid,'editorialowner'),
 ('e6000000-0000-4000-8000-000000000002'::uuid,'editorialoperator'),
 ('e6000000-0000-4000-8000-000000000003'::uuid,'editorialnonoperator')
) users(id,username);
select set_config('app.role_change','allowed',true);
update public.profiles set role='admin' where id in ('e6000000-0000-4000-8000-000000000002','e6000000-0000-4000-8000-000000000003');
select set_config('app.role_change','',true);
insert into editorial_private.operator values('e6000000-0000-4000-8000-000000000002');

create temp table editor_fixture as select n,gen_random_uuid() id from generate_series(1,13) n;
insert into public.listings(id,owner_id,title,status,published_at,ownership_history)
select id,'e6000000-0000-4000-8000-000000000001','Editorial '||n,'published',case when n=13 then null else now()-make_interval(days=>n) end,'Historia del auto.' from editor_fixture;
insert into public.listing_documentation(listing_id,document_type,taxes_current,registration_card,emissions_status)
select id,'original_invoice','yes','yes','not_applicable' from editor_fixture;
insert into public.listing_service_records(listing_id,description,service_date)
select id,'Servicio documentado',current_date from editor_fixture;
insert into public.listing_media(listing_id,storage_path,media_type,mime_type,file_size_bytes,width,height,uploaded_by,sort_order,is_cover)
select f.id,f.id::text||'/'||gen_random_uuid()||'.webp','image','image/webp',1024,case when f.n=12 then 1599 else 1600 end,1000,
  'e6000000-0000-4000-8000-000000000001',i,i=1
from editor_fixture f cross join generate_series(1,12) i;
insert into storage.objects(bucket_id,name) select 'listing-media',storage_path from public.listing_media where listing_id in(select id from editor_fixture);
update public.listings set brand_text='Mazda',model_text='MX-5',year=2020,mileage_km=0,price_mxn=500000,city='Guadalajara',state_region='Jalisco',transmission='Manual',owner_description=repeat('Historia ',16),has_known_issues=false,has_modifications=false,engine='2.0',drivetrain='Trasera',exterior_color='Rojo',interior_color='Negro' where id in(select id from editor_fixture);
update public.listing_service_records set document_available=true where listing_id in(select id from editor_fixture);
update public.listing_documentation set legal_origin='national',registration_region='Jalisco',insurance_current='yes' where listing_id in(select id from editor_fixture);
update public.listing_media set shot=(array['frente34','lateral_izq','trasera34','asientos_del','tablero','motor'])[sort_order]::public.listing_photo_shot where listing_id in(select id from editor_fixture) and sort_order between 1 and 6;
update public.listing_media set shot=(array['frente','trasera','cajuela','llantas'])[sort_order-6]::public.listing_photo_shot where listing_id in(select id from editor_fixture) and sort_order in (7,8,9,10);
create temp table editor_results (label text primary key, data jsonb);
grant select on editor_fixture to authenticated;
grant all on editor_results to authenticated;
select is((select count(*) from editorial_private.scores s join editor_fixture f on f.id=s.id),12::bigint,'cover threshold is inclusive');
select ok(exists(select 1 from editorial_private.scores s join editor_fixture f on f.id=s.id where f.n=13),'missing legacy publication date contributes zero recency without disqualification');
select is((editorial_private.select_home('2030-01-07 06:00:00+00')->'weekly'->>'startsAt')::timestamptz,'2030-01-07 06:00:00+00'::timestamptz,'week starts at Monday midnight in Mexico City');
insert into editor_results values('initial',editorial_private.select_home('2030-01-07 06:00:00+00'));
select is(jsonb_array_length((select data->'premium' from editor_results where label='initial')),4,'four premium picks');
select is(jsonb_array_length((select data->'featured' from editor_results where label='initial')),6,'six featured picks');
select is((select count(distinct item->>'listingId') from editor_results e cross join lateral jsonb_array_elements(jsonb_build_array(e.data->'weekly')||(e.data->'premium')||(e.data->'featured')) item where label='initial'),11::bigint,'all three tiers are disjoint');
select isnt(editorial_private.select_home('2030-01-14 06:00:00+00')->'weekly'->>'listingId',(select data->'weekly'->>'listingId' from editor_results where label='initial'),'next week excludes last week');
select is(editorial_private.select_home('2030-01-07 20:00:00+00')->'weekly'->>'listingId',(select data->'weekly'->>'listingId' from editor_results where label='initial'),'automatic pick remains stable within its week');
select ok(not has_function_privilege('anon','public.get_editorial_admin_state()','EXECUTE'),'anon cannot access admin state');

set local role authenticated;
select set_config('request.jwt.claim.sub','e6000000-0000-4000-8000-000000000003',true);
select is(public.get_editorial_admin_state()->>'ok','true','ordinary admin can load the Editorial panel');
select is(public.get_editorial_admin_state()->'data'->>'canEdit','false','ordinary admin panel is read-only');
select is(public.update_editorial_selection(0,null,null,null,null,null,null)->>'code','FORBIDDEN','ordinary admin cannot edit Editorial without operator membership');
select set_config('request.jwt.claim.sub','e6000000-0000-4000-8000-000000000002',true);
insert into editor_results values('admin',public.update_editorial_selection(0,'premium',array[(select id from editor_fixture where n=11)],now()-interval '1 minute',now()+interval '1 day',null,null));
select is((select data->'data'->>'revision' from editor_results where label='admin'),'1','explicit operator creates a schedule');
select is((select data->'data'->'selection'->'premium'->0->>'listingId' from editor_results where label='admin'),(select id::text from editor_fixture where n=11),'active pin precedes automatically ranked picks');
select is(public.update_editorial_selection(0,'premium',array[]::uuid[],now(),now()+interval '2 days',null,null)->>'code','CONFLICT','stale revision cannot overwrite');
select is(public.update_editorial_selection(1,'premium',array[]::uuid[],now(),now()+interval '2 days',null,null)->>'code','SCHEDULE_OVERLAP','overlapping schedule is rejected');
select is(public.update_editorial_selection(1,null,null,null,null,null,(select (data->'data'->'schedules'->0->>'id')::uuid from editor_results where label='admin'))->'data'->>'revision','2','cancellation bumps revision');
reset role;
select is((select count(*) from editorial_private.audit where actor_id='e6000000-0000-4000-8000-000000000002'),2::bigint,'operator events are audited');
select * from finish();
rollback;
