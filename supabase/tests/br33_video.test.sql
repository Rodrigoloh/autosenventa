begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_user_meta_data) values
 ('e3300000-0000-4000-8000-000000000001','authenticated','authenticated','br33owner@example.test','x',now(),'{"username":"br33owner"}'),
 ('e3300000-0000-4000-8000-000000000002','authenticated','authenticated','br33staff@example.test','x',now(),'{"username":"br33staff"}');
select set_config('app.role_change','allowed',true);
update public.profiles set role='staff' where id='e3300000-0000-4000-8000-000000000002';
select set_config('app.role_change','',true);
insert into public.listings(id,owner_id,title) values
 ('e3310000-0000-4000-8000-000000000001','e3300000-0000-4000-8000-000000000001','BR33');
insert into public.listing_videos(listing_id,type,external_url) values
 ('e3310000-0000-4000-8000-000000000001','walkaround','https://youtu.be/legacy');
select is((select file_size_limit from storage.buckets where id='listing-videos'),50000000::bigint,'bucket caps bytes');
select is((select public from storage.buckets where id='listing-videos'),false,'bucket private');
create temp table reserved_video(video_id uuid,object_path text);
grant select,insert on reserved_video to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','e3300000-0000-4000-8000-000000000001',true);
select throws_ok($$select public.reserve_listing_video('e3310000-0000-4000-8000-000000000001','image/jpeg')$$,'P0001','Invalid video MIME','only allowed video types');
insert into reserved_video select * from public.reserve_listing_video('e3310000-0000-4000-8000-000000000001','video/quicktime');
select ok((select public.can_upload_listing_video(object_path) from reserved_video),'owner reservation allows exactly its path');
select throws_ok($$select public.reserve_listing_video('e3310000-0000-4000-8000-000000000001','video/mp4')$$,'23505',null,'only one upload per listing');
select throws_ok($$insert into public.listing_videos(listing_id,type,external_url) values('e3310000-0000-4000-8000-000000000001','walkaround','https://youtu.be/new')$$,'42501',null,'no direct new links');
select throws_ok($$select public.save_listing_rich('e3310000-0000-4000-8000-000000000001','{"listing_videos":[{"external_url":"https://youtu.be/new"}]}')$$,'P0001','External video links are read-only','rich save rejects new links');
select ok(not has_function_privilege('authenticated','public.finalize_listing_video(uuid,uuid)','EXECUTE'),'finalization only trusted server');
reset role;
insert into storage.objects(bucket_id,name,metadata) select 'listing-videos',object_path,'{"size":50000001,"mimetype":"video/quicktime"}' from reserved_video;
select throws_ok($$select public.finalize_listing_video(video_id,'e3300000-0000-4000-8000-000000000001') from reserved_video$$,'P0001','Verified video object missing','over 50 MB rejected');
update storage.objects set metadata='{"size":50000000,"mimetype":"video/mp4"}' where bucket_id='listing-videos' and name=(select object_path from reserved_video);
select throws_ok($$select public.finalize_listing_video(video_id,'e3300000-0000-4000-8000-000000000001') from reserved_video$$,'P0001','Verified video object missing','MIME must match reserved container');
update storage.objects set metadata='{"size":50000000,"mimetype":"video/quicktime"}' where bucket_id='listing-videos' and name=(select object_path from reserved_video);
select lives_ok($$select public.finalize_listing_video(video_id,'e3300000-0000-4000-8000-000000000001') from reserved_video$$,'exactly 50 MB accepted without client duration');
select is((select duration_seconds from public.listing_videos where id=(select video_id from reserved_video)),null::integer,'server does not record duration as verified');
set local role authenticated;
select set_config('request.jwt.claim.sub','e3300000-0000-4000-8000-000000000002',true);
select is(public.get_listing_video_path('e3310000-0000-4000-8000-000000000001'),(select object_path from reserved_video),'staff can read draft video');
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select is(public.get_listing_video_path('e3310000-0000-4000-8000-000000000001'),null::text,'anonymous cannot read draft video');
reset role;
select set_config('request.jwt.claim.sub','e3300000-0000-4000-8000-000000000002',true);
select set_config('app.status_transition','allowed',true);
update public.listings set status='published' where id='e3310000-0000-4000-8000-000000000001';
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select is(public.get_listing_video_path('e3310000-0000-4000-8000-000000000001'),null::text,'published without approval still private');
select is(public.get_public_listing_rich('e3310000-0000-4000-8000-000000000001')->'videos'->0->>'external_url','https://youtu.be/legacy','legacy link stays readable');
reset role;
insert into public.listing_submissions(listing_id,submitted_by,attest_owner_authorized,attest_information_truthful,attest_modifications_and_issues_disclosed,attest_legal_documentation,attestation_version)
values('e3310000-0000-4000-8000-000000000001','e3300000-0000-4000-8000-000000000001',true,true,true,true,'2026-07-20-v1');
insert into public.listing_review_decisions(submission_id,listing_id,reviewer_id,decision)
select id,listing_id,'e3300000-0000-4000-8000-000000000002','approved' from public.listing_submissions where listing_id='e3310000-0000-4000-8000-000000000001';
grant select on reserved_video to anon;
set local role anon;
select is(public.get_listing_video_path('e3310000-0000-4000-8000-000000000001'),(select object_path from reserved_video),'public after staff approval');
reset role;
select set_config('request.jwt.claim.sub','e3300000-0000-4000-8000-000000000002',true);
update public.listings set status='draft',published_at=null where id='e3310000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','e3300000-0000-4000-8000-000000000001',true);
select is(public.detach_listing_video('e3310000-0000-4000-8000-000000000001'),(select object_path from reserved_video),'detach returns object for cleanup');
select is(public.get_listing_video_path('e3310000-0000-4000-8000-000000000001'),null::text,'detached object no longer signed');
reset role;
select * from finish();
rollback;
