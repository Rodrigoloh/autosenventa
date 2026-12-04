begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

insert into auth.users(id,email,raw_user_meta_data) values
 ('fe160000-0000-4000-8000-000000000001','saved-first@example.test','{"username":"savedfirst"}'),
 ('fe160000-0000-4000-8000-000000000002','saved-second@example.test','{"username":"savedsecond"}');
insert into public.listings(id,owner_id,title,status,published_at) values
 ('fe160000-0000-4000-8000-000000000011','fe160000-0000-4000-8000-000000000002','First','published',now()),
 ('fe160000-0000-4000-8000-000000000012','fe160000-0000-4000-8000-000000000002','Second','published',now());

set local role authenticated;
select set_config('request.jwt.claim.sub','fe160000-0000-4000-8000-000000000001',true);
select is(public.set_saved_listing('fe160000-0000-4000-8000-000000000011',true),'SAVED','save published listing');
select is(public.set_saved_listing('fe160000-0000-4000-8000-000000000011',true),'SAVED','repeat save is idempotent');
select is((select count(*) from public.saved_listings),1::bigint,'only one own row exists');
select is(public.get_saved_listing_state(array['fe160000-0000-4000-8000-000000000011'::uuid]),'{"fe160000-0000-4000-8000-000000000011":true}'::jsonb,'owner sees own saved state');
select ok(not has_table_privilege('authenticated','public.saved_listings','INSERT'),'direct writes cannot bypass caller and rate checks');
select is(public.set_saved_listing('fe160000-0000-4000-8000-000000000012',true),'SAVED','save another listing');
select is(public.list_saved_listings(1,null,null)->'rows'->0->>'listing_id','fe160000-0000-4000-8000-000000000012','ties order by listing id');
select is(public.list_saved_listings(1,now(),'fe160000-0000-4000-8000-000000000012')->'rows'->0->>'listing_id','fe160000-0000-4000-8000-000000000011','cursor continues after tie');

select set_config('request.jwt.claim.sub','fe160000-0000-4000-8000-000000000002',true);
select is((select count(*) from public.saved_listings),0::bigint,'another user cannot read saved rows');
select is(public.set_saved_listing('fe160000-0000-4000-8000-000000000011',false),'UNSAVED','a different user cannot remove the row');
select is(public.get_saved_listing_state(array['fe160000-0000-4000-8000-000000000011'::uuid]),'{"fe160000-0000-4000-8000-000000000011":false}'::jsonb,'another user gets false');

reset role;
select set_config('request.jwt.claim.sub','',true);
set local role anon;
select ok(not has_table_privilege('anon','public.saved_listings','SELECT'),'anonymous cannot read table');
select is(public.set_saved_listing('fe160000-0000-4000-8000-000000000011',true),'AUTH_REQUIRED','anonymous mutation requires a session');
select is(public.get_saved_listing_state(array['fe160000-0000-4000-8000-000000000011'::uuid]),'{"fe160000-0000-4000-8000-000000000011":false}'::jsonb,'anonymous state is always false');
reset role;
select set_config('app.status_transition','allowed',true);
update public.listings set status = 'paused' where id = 'fe160000-0000-4000-8000-000000000011';
update public.listings set status = 'archived' where id = 'fe160000-0000-4000-8000-000000000012';
update public.saved_listing_limits set changes = 40, window_started_at = clock_timestamp()
where user_id = 'fe160000-0000-4000-8000-000000000001';

set local role authenticated;
select set_config('request.jwt.claim.sub','fe160000-0000-4000-8000-000000000001',true);
select is(public.list_saved_listings(20,null,null),'{"rows":[],"hiddenCount":2}'::jsonb,'both paused and archived are hidden and counted');
select is((select count(*) from public.saved_listings),2::bigint,'state changes preserve saved rows');
select is(public.set_saved_listing('fe160000-0000-4000-8000-000000000011',true),'NOT_FOUND','paused listing cannot be saved');
select is(public.set_saved_listing('fe160000-0000-4000-8000-000000000011',false),'RATE_LIMITED','rate limiter guards changes');
select is(public.set_saved_listing('fe160000-0000-4000-8000-000000000099',false),'UNSAVED','idempotent unsave is not rate limited');
select * from finish();
rollback;
