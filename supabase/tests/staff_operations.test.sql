begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

insert into auth.users(id,email,raw_user_meta_data)
values
 ('e8500000-0000-4000-8000-000000000001','ops-admin@example.test','{"username":"opsadmin"}'),
 ('e8500000-0000-4000-8000-000000000002','ops-staff@example.test','{"username":"opsstaff"}'),
 ('e8500000-0000-4000-8000-000000000003','ops-seller@example.test','{"username":"opsseller"}'),
 ('e8500000-0000-4000-8000-000000000004','ops-reporter@example.test','{"username":"opsreporter"}');
select set_config('app.role_change','allowed',true);
update public.profiles set role='admin' where id='e8500000-0000-4000-8000-000000000001';
update public.profiles set role='staff' where id='e8500000-0000-4000-8000-000000000002';
update public.profiles set role='user' where role='admin' and id<>'e8500000-0000-4000-8000-000000000001';
select set_config('app.role_change','',true);

insert into public.listings(id,owner_id,title,variant,status,submitted_at)
select gen_random_uuid(),'e8500000-0000-4000-8000-000000000003','Ops queue '||n,'Ops queue '||n,'submitted',
       now()-interval '12 months'+n*interval '1 day'
from generate_series(1,12) n;
insert into public.listings(id,owner_id,title,status,reviewer_id,review_started_at,published_at) values
 ('e8510000-0000-4000-8000-000000000001','e8500000-0000-4000-8000-000000000003','Ops public','published',null,null,now()),
 ('e8510000-0000-4000-8000-000000000002','e8500000-0000-4000-8000-000000000003','Ops paused','paused',null,null,now()),
 ('e8510000-0000-4000-8000-000000000003','e8500000-0000-4000-8000-000000000003','Ops in review','in_review','e8500000-0000-4000-8000-000000000002',now(),null);
insert into seller_access_private.first_publications(listing_id,published_at)
values ('e8510000-0000-4000-8000-000000000002',now());
insert into seller_access_private.applications(user_id,brand,model,model_year,city,description,photo_path)
values ('e8500000-0000-4000-8000-000000000004','Alfa','Spider',1990,'Puebla','Datos completos para solicitar acceso.','fixture/ops.webp');
insert into public.listing_status_history(listing_id,from_status,to_status,actor_id)
values ('e8510000-0000-4000-8000-000000000003','submitted','in_review','e8500000-0000-4000-8000-000000000002');
insert into public.listing_comments(id,listing_id,author_id,body)
values ('e8520000-0000-4000-8000-000000000001','e8510000-0000-4000-8000-000000000001','e8500000-0000-4000-8000-000000000003','Texto de prueba');
insert into public.listing_comment_reports(comment_id,reporter_id,reason)
values
 ('e8520000-0000-4000-8000-000000000001','e8500000-0000-4000-8000-000000000004','spam'),
 ('e8520000-0000-4000-8000-000000000001','e8500000-0000-4000-8000-000000000004','other');
insert into public.listing_comment_moderation_events(comment_id,actor_id,action)
values ('e8520000-0000-4000-8000-000000000001','e8500000-0000-4000-8000-000000000002','hidden');

select ok(not has_function_privilege('anon','public.get_staff_dashboard()','EXECUTE'),'anonymous cannot read the dashboard');
select ok(not has_table_privilege('authenticated','staff_ops_private.role_audit','SELECT'),'private audit has no direct client grant');
set local role authenticated;
select set_config('request.jwt.claim.sub','e8500000-0000-4000-8000-000000000003',true);
select is(public.get_staff_dashboard()->>'code','FORBIDDEN','ordinary owner cannot read operations');
select is(staff_ops_private.seller_metrics(),null::jsonb,'direct seller metrics does not expose data to ordinary users');
select set_config('request.jwt.claim.sub','e8500000-0000-4000-8000-000000000002',true);
select is(public.get_staff_dashboard()->>'ok','true','staff reads operations through RLS');
select ok((public.get_staff_dashboard()->'data'->'queue'->>'pending')::int>=12,'dashboard counts submitted listings');
select ok((public.get_staff_dashboard()->'data'->'queue'->>'mine')::int>=1,'dashboard counts assignments for the viewer');
select is(jsonb_array_length(public.get_staff_dashboard()->'data'->'oldestPending'),10,'only ten oldest pending are returned');
select ok((public.get_staff_dashboard()->'data'->'oldestPending'->0->>'submittedAt')::timestamptz <
          (public.get_staff_dashboard()->'data'->'oldestPending'->9->>'submittedAt')::timestamptz,'oldest pending order is chronological');
select ok((public.get_staff_dashboard()->'data'->>'pendingSellerApplications')::int>=1,'staff receives pending applications count');
select is((public.get_staff_dashboard()->'data'->>'reportedComments')::int,
          (select count(distinct comment_id)::int from public.listing_comment_reports where status='pending'),'reports count distinct comments');
select ok((public.get_staff_dashboard()->'data'->'weeklyQuota'->>'used')::int >
          (public.get_staff_dashboard()->'data'->>'newPublishedThisWeek')::int,'paused first publications still consume quota');
select ok((public.get_staff_dashboard()->'data'->>'newUsersLast7Days')::int>=4,'counts profiles in the last seven days');
select ok(exists(select 1 from jsonb_array_elements(public.get_staff_dashboard()->'data'->'recentStaffActions') item
          where item->>'kind'='listingStatus' and item->>'actorUsername'='opsstaff'),'staff status transition is in the feed');
select ok(exists(select 1 from jsonb_array_elements(public.get_staff_dashboard()->'data'->'recentStaffActions') item
          where item->>'kind'='commentModeration' and item->>'actorUsername'='opsstaff'
          and not (item ?| array['notes','actorId','reporterId','body'])),'moderation feed has no sensitive material');
select is(public.list_users_with_roles()->>'code','FORBIDDEN','staff cannot read the admin directory');
select is(public.get_seller_program_settings()->>'code','FORBIDDEN','staff cannot read admin settings');
select is(public.update_seller_program_settings(true,100,4,5)->>'code','FORBIDDEN','staff cannot update admin settings');
select is(public.set_user_role('e8500000-0000-4000-8000-000000000003','staff','Prueba')->>'code','FORBIDDEN','staff cannot assign roles');

select set_config('request.jwt.claim.sub','e8500000-0000-4000-8000-000000000001',true);
select is(public.list_users_with_roles('OPSSELLER')->'data'->'items'->0->>'role','user','admin can search by case-insensitive username');
select ok(not (public.list_users_with_roles('opsseller')->'data'->'items'->0 ? 'email'),'admin role directory omits email');
select is(public.set_user_role('e8500000-0000-4000-8000-000000000001','staff','Reducir rol')->>'code','LAST_ADMIN','last admin cannot be demoted');
select is(public.set_user_role('e8500000-0000-4000-8000-000000000003','staff','   ')->>'code','INVALID','reason is mandatory');
select is(public.set_user_role('e8500000-0000-4000-8000-000000000003','staff','Se aprobó acceso de staff')->'data'->>'role','staff','admin can update a role');
select is(public.set_user_role('e8500000-0000-4000-8000-000000000003','staff','Reintento')->>'ok','true','same role assignment is idempotent');
select is(public.update_seller_program_settings(true,0,4,5)->>'code','INVALID','weekly limit is validated');
select is(public.update_seller_program_settings(true,100,4,5)->>'ok','true','admin can update all seller settings');
select is(public.get_seller_program_settings()->'data','{"enabled":true,"weeklyLimit":100,"activeListingLimit":4,"invitesPerSeller":5}'::jsonb,'settings read returns updated configuration');
reset role;
select is((select count(*)::int from staff_ops_private.role_audit where user_id='e8500000-0000-4000-8000-000000000003'
           and actor_id='e8500000-0000-4000-8000-000000000001' and reason='Se aprobó acceso de staff'),1,'role audit records actor, subject and reason once');
select is((select count(*)::int from staff_ops_private.seller_settings_audit where actor_id='e8500000-0000-4000-8000-000000000001'),1,'settings changes are recorded');

select * from finish();
rollback;
