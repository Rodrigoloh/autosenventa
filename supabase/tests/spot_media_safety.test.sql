begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,email,raw_user_meta_data) values
 ('ae720000-0000-4000-8000-000000000001','media-cleanup@example.test','{"username":"spotcleanup"}');
insert into public.spots(id,owner_id,slug) values
 ('ae720000-0000-4000-8000-000000000002','ae720000-0000-4000-8000-000000000001','cleanup-tests');
insert into public.spot_revisions(id,spot_id,status,title,description,category,city,region,updated_at) values
 ('ae720000-0000-4000-8000-000000000003','ae720000-0000-4000-8000-000000000002','rejected','Old','Old','track','Puebla','Puebla',now()-interval '91 days'),
 ('ae720000-0000-4000-8000-000000000004','ae720000-0000-4000-8000-000000000002','approved','Current','Current','track','Puebla','Puebla',now()-interval '180 days'),
 ('ae720000-0000-4000-8000-000000000005','ae720000-0000-4000-8000-000000000002','rejected','Recent','Recent','track','Puebla','Puebla',now()-interval '89 days');
update public.spots set published_revision_id='ae720000-0000-4000-8000-000000000004' where slug='cleanup-tests';
insert into storage.objects(bucket_id,name,created_at) values
 ('spot-media','cleanup-test-unlinked.webp',now()-interval '25 hours'),
 ('spot-media','cleanup-test-fresh.webp',now()-interval '23 hours'),
 ('spot-media','cleanup-test-rejected.webp',now()-interval '91 days'),
 ('spot-media','cleanup-test-published.webp',now()-interval '180 days'),
 ('spot-media','cleanup-test-recent-rejected.webp',now()-interval '91 days');
insert into public.spot_media(revision_id,storage_path,alt_text,sort_order) values
 ('ae720000-0000-4000-8000-000000000003','cleanup-test-rejected.webp','Old',0),
 ('ae720000-0000-4000-8000-000000000003','cleanup-test-missing.webp','Missing',1),
 ('ae720000-0000-4000-8000-000000000004','cleanup-test-published.webp','Published',0),
 ('ae720000-0000-4000-8000-000000000005','cleanup-test-recent-rejected.webp','Recent',0);
select ok(not has_function_privilege('authenticated','public.list_spot_media_cleanup_candidates(integer)','EXECUTE'),'cleanup list private');
select ok(not has_function_privilege('authenticated','public.finish_spot_media_cleanup(text)','EXECUTE'),'cleanup writes private');
select ok(not has_function_privilege('authenticated','public.mutate_spot_internal(text,uuid,jsonb)','EXECUTE'),'raw attachment internal');
select results_eq(
 $$select path,reason from public.list_spot_media_cleanup_candidates(500) where path like 'cleanup-test-%' order by path$$,
 $$values ('cleanup-test-missing.webp'::text,'rejected_missing'::text),
          ('cleanup-test-rejected.webp','rejected'),('cleanup-test-unlinked.webp','unlinked')$$,
 'candidates preserve published, recently rejected and fresh unlinked files'
);
select public.finish_spot_media_cleanup('cleanup-test-rejected.webp');
select public.finish_spot_media_cleanup('cleanup-test-missing.webp');
select public.finish_spot_media_cleanup('cleanup-test-published.webp');
select is((select count(*) from public.spot_media where storage_path='cleanup-test-missing.webp'),0::bigint,'retry removes the stale link');
select is((select count(*) from public.spot_media where storage_path in ('cleanup-test-rejected.webp','cleanup-test-published.webp')),2::bigint,'existing objects and approved links protected');
select * from finish();
rollback;
