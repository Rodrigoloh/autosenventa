begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users(id,email,raw_user_meta_data) values
  ('e8000000-0000-4000-8000-000000000001','summary-owner@example.test','{"username":"summaryowner"}'),
  ('e8000000-0000-4000-8000-000000000002','summary-staff@example.test','{"username":"summarystaff"}');
select set_config('app.role_change','allowed',true);
update public.profiles set role='staff' where id='e8000000-0000-4000-8000-000000000002';
select set_config('app.role_change','',true);

insert into public.listings(id,owner_id,title,variant,status,published_at,engine,transmission,body_style) values
  ('e8100000-0000-4000-8000-000000000001','e8000000-0000-4000-8000-000000000001','Summary','summary-qa','published','2026-01-01 12:00+00','2.0 L','Manual','Coupé'),
  ('e8100000-0000-4000-8000-000000000002','e8000000-0000-4000-8000-000000000001','Summary','summary-qa','published','2026-03-01 12:00+00',null,'CVT','Sedán'),
  ('e8100000-0000-4000-8000-000000000003','e8000000-0000-4000-8000-000000000001','Summary','summary-qa','published','2026-02-01 12:00+00',null,'Otra','SUV'),
  ('e8100000-0000-4000-8000-000000000004','e8000000-0000-4000-8000-000000000001','Summary','summary-qa','published','2026-01-03 12:00+00',null,null,'SUV'),
  ('e8100000-0000-4000-8000-000000000005','e8000000-0000-4000-8000-000000000001','Summary','summary-qa','draft',null,null,'Manual','Coupé');
insert into public.listing_status_history(listing_id,from_status,to_status,actor_id,created_at) values
  ('e8100000-0000-4000-8000-000000000001','in_review','published','e8000000-0000-4000-8000-000000000002','2026-01-01 12:00+00'),
  ('e8100000-0000-4000-8000-000000000001','paused','published','e8000000-0000-4000-8000-000000000002','2026-04-01 12:00+00');
select is((select published_at from public.get_public_listing('e8100000-0000-4000-8000-000000000001')),
  '2026-04-01 12:00+00'::timestamptz,'public projection uses the most recent publication event');
select is((select published_at from public.get_public_listing('e8100000-0000-4000-8000-000000000002')),
  '2026-03-01 12:00+00'::timestamptz,'legacy publication retains its known date');
select is((select engine from public.get_public_listing('e8100000-0000-4000-8000-000000000001')),'2.0 L','exact engine text stays public');
select is((select updated_at from public.get_public_listing('e8100000-0000-4000-8000-000000000001')),null::timestamptz,'status history is not evidence of an owner edit');
select is(public.get_marketplace_catalog('{"q":"summary-qa"}','newest',1,12)->'ids'->>0,
  'e8100000-0000-4000-8000-000000000001','catalog newest uses latest publication, not first');
select is((select listing_id::text from public.get_public_listing_dates(array['e8100000-0000-4000-8000-000000000001'::uuid,'e8100000-0000-4000-8000-000000000002'::uuid]) limit 1),
  'e8100000-0000-4000-8000-000000000001','card projection orders by latest publication');
select is(public.get_marketplace_total('{"q":"summary-qa","transmission":"manual"}'),1::bigint,'manual filter excludes drafts');
select is(public.get_marketplace_total('{"q":"summary-qa","transmission":"automatica"}'),1::bigint,'CVT belongs to automatic');
select is(public.get_marketplace_total('{"q":"summary-qa","transmission":"otra"}'),1::bigint,'missing transmission is not classified as other');
select is(public.get_marketplace_total('{"q":"summary-qa"}'),4::bigint,'missing transmission still contributes to unfiltered total');
select is(public.get_marketplace_catalog('{"q":"summary-qa","transmission":"manual"}','newest',1,12)->>'total','1','catalog matches transmission total');
select is(public.get_marketplace_facets('{"q":"summary-qa","transmission":"manual"}','[]','[]',array['Sedán'])->'style'->0->>'count','0',
  'other facets respect transmission');
select is(public.get_marketplace_facets('{"q":"summary-qa","transmission":"manual"}','[]','[]',array['Sedán'])->'transmission'->1->>'count','1',
  'transmission facet ignores its own selection');
select ok(not has_schema_privilege('anon','listing_summary_private','USAGE'),'tracking is private');

select set_config('app.status_transition','allowed',true);
update public.listings set status='changes_requested' where id='e8100000-0000-4000-8000-000000000001';
select set_config('app.status_transition','',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','e8000000-0000-4000-8000-000000000001',true);
update public.listings set engine='2.0 L actualizado' where id='e8100000-0000-4000-8000-000000000001';
update public.listings set engine='Borrador' where id='e8100000-0000-4000-8000-000000000005';
insert into public.listing_service_records(listing_id,description) values
  ('e8100000-0000-4000-8000-000000000001','Servicio del titular');
reset role;
select ok(exists(select 1 from listing_summary_private.owner_edits where listing_id='e8100000-0000-4000-8000-000000000001'),'owner saved post-publication changes');
select ok(not exists(select 1 from listing_summary_private.owner_edits where listing_id='e8100000-0000-4000-8000-000000000005'),'never published drafts do not record an edit');

select set_config('request.jwt.claim.sub','e8000000-0000-4000-8000-000000000002',true);
select set_config('app.status_transition','allowed',true);
update public.listings set status='published' where id='e8100000-0000-4000-8000-000000000001';
select set_config('app.status_transition','',true);
select is((select updated_at from public.get_public_listing('e8100000-0000-4000-8000-000000000001')),
  (select edited_at from listing_summary_private.owner_edits where listing_id='e8100000-0000-4000-8000-000000000001'),
  'republishing returns the owner edit date');
select * from finish();
rollback;
