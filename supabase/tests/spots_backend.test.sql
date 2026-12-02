begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id, email, raw_user_meta_data)
values ('ae710000-0000-4000-8000-000000000001','spot-owner@example.test','{"username":"spotowner"}'),
 ('ae710000-0000-4000-8000-000000000002','spot-reader@example.test','{"username":"spotreader"}'),
 ('ae710000-0000-4000-8000-000000000003','spot-staff@example.test','{"username":"spotstaff"}');
select set_config('app.role_change','allowed',true);
update public.profiles set role='staff' where id='ae710000-0000-4000-8000-000000000003';
select set_config('app.role_change','',true);

set local role authenticated;
select set_config('request.jwt.claim.sub','ae710000-0000-4000-8000-000000000001',true);
create temp table spot_fixture as select public.mutate_spot('create',null,
 '{"slug":"test-track","title":"Original","description":"Public track","category":"track","city":"Puebla","region":"Puebla"}') result;
grant select on spot_fixture to anon;
select is((select result->>'revisionStatus' from spot_fixture),'draft','creates a draft');
select is((select count(*) from public.get_public_spots('test-track')),0::bigint,'draft is private');
select throws_ok($$select public.mutate_spot('approve',(select (result->>'spotId')::uuid from spot_fixture))$$,'P0001','SPOT_FORBIDDEN','owner cannot approve');
select throws_ok($$select public.mutate_spot('attach_media',(select (result->>'spotId')::uuid from spot_fixture),'{"path":"invalid"}')$$,'P0001','SPOT_INVALID_MEDIA','cannot attach arbitrary path');
select is(public.mutate_spot('submit',(select (result->>'spotId')::uuid from spot_fixture))->>'revisionStatus','submitted','submits');
select throws_ok($$select public.mutate_spot('edit',(select (result->>'spotId')::uuid from spot_fixture))$$,'P0001','SPOT_INVALID_STATE','submitted revision cannot be edited');
select set_config('request.jwt.claim.sub','ae710000-0000-4000-8000-000000000002',true);
select is((select count(*) from public.spots),0::bigint,'another member cannot read private spot');
select throws_ok($$select public.mutate_spot('submit',(select (result->>'spotId')::uuid from spot_fixture))$$,'P0001','SPOT_NOT_FOUND','private spot mutation does not disclose existence');
select set_config('request.jwt.claim.sub','ae710000-0000-4000-8000-000000000003',true);
select is(public.mutate_spot('claim',(select (result->>'spotId')::uuid from spot_fixture))->>'revisionStatus','in_review','staff claims');
select throws_ok($$select public.mutate_spot('claim',(select (result->>'spotId')::uuid from spot_fixture))$$,'P0001','SPOT_INVALID_STATE','second claim fails');
select throws_ok($$select public.mutate_spot('approve',(select (result->>'spotId')::uuid from spot_fixture),'{"revisionId":"ae710000-0000-4000-8000-000000000001"}')$$,'P0001','SPOT_INVALID_STATE','stale approval rejected');
select is(public.mutate_spot('approve',(select (result->>'spotId')::uuid from spot_fixture),
 (select jsonb_build_object('revisionId',result->>'revisionId') from spot_fixture))->>'revisionStatus','approved','staff publishes');
select is((select count(*) from public.spot_audit),4::bigint,'successful transitions are audited');
select throws_ok($$update public.spot_audit set note='changed'$$,'42501',null,'even staff cannot change audit rows');

set local role anon;
select set_config('request.jwt.claim.sub','',true);
select is((select title from public.get_public_spots('test-track')), 'Original','anonymous sees approved content');
select ok((select not(to_jsonb(s) ?| array['owner_id','reviewer_id','storage_path']) from public.get_public_spots('test-track') s),'projection hides private fields');
select ok(not has_table_privilege('anon','public.spot_reports','SELECT'),'anonymous cannot read reports');

set local role authenticated;
select set_config('request.jwt.claim.sub','ae710000-0000-4000-8000-000000000002',true);
select is(public.mutate_spot('favorite',(select (result->>'spotId')::uuid from spot_fixture),'{"active":true}')->>'viewerFavorited','true','member favorites');
select is(public.mutate_spot('favorite',(select (result->>'spotId')::uuid from spot_fixture),'{"active":true}')->>'viewerFavorited','true','favorite is idempotent');
select is((select favorite_count from public.get_public_spots('test-track')),1::bigint,'only one vote counted');
create temp table spot_report_fixture as select public.mutate_spot('report',(select (result->>'spotId')::uuid from spot_fixture),'{"reason":"privacy"}') result;
select throws_ok($$select public.mutate_spot('report',(select (result->>'spotId')::uuid from spot_fixture),'{"reason":"privacy"}')$$,'P0001','SPOT_CONFLICT','report deduplicated');
select is((select count(*) from public.spot_reports),0::bigint,'member cannot read reports');
select set_config('request.jwt.claim.sub','ae710000-0000-4000-8000-000000000001',true);
select is(public.mutate_spot('edit',(select (result->>'spotId')::uuid from spot_fixture),
 '{"title":"Pending","description":"New proposal","category":"track","city":"Puebla","region":"Puebla"}')->>'revisionStatus','draft','owner can propose an update');
select is((select title from public.get_public_spots('test-track')),'Original','draft does not replace approved version');
select set_config('request.jwt.claim.sub','ae710000-0000-4000-8000-000000000003',true);
select throws_ok($$select public.mutate_spot('hide',(select (result->>'spotId')::uuid from spot_fixture))$$,'P0001','SPOT_NOTE_REQUIRED','hide needs reason');
select is(public.mutate_spot('hide',(select (result->>'spotId')::uuid from spot_fixture),'{"note":"Privacy review"}')->>'hidden','true','staff hides');
select is((select count(*) from public.get_public_spots('test-track')),0::bigint,'hidden spot disappears');
select is(public.mutate_spot('resolve_report',(select (result->>'spotId')::uuid from spot_fixture),
 (select jsonb_build_object('reportId',result->>'reportId','resolution','actioned','note','Hidden') from spot_report_fixture))->>'reportId',
 (select result->>'reportId' from spot_report_fixture),'staff resolves report');
select is(public.mutate_spot('restore',(select (result->>'spotId')::uuid from spot_fixture),'{"note":"Privacy verified"}')->>'hidden','false','staff restores');
select * from finish();
rollback;
