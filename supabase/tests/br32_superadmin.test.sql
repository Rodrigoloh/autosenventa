begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_user_meta_data) values
 ('5d97d998-572b-4f8f-b057-7257278e32ee','authenticated','authenticated','br32rodrigo@example.test','x',now(),'{"username":"rodrigo"}') on conflict(id) do nothing;
insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_user_meta_data) values
 ('e3250000-0000-4000-8000-000000000001','authenticated','authenticated','br32roleadmin@example.test','x',now(),'{"username":"br32roleadmin"}'),
 ('e3250000-0000-4000-8000-000000000002','authenticated','authenticated','br32rolestaff@example.test','x',now(),'{"username":"br32rolestaff"}');
select set_config('app.role_change','allowed',true);
update public.profiles set role='superadmin' where id='5d97d998-572b-4f8f-b057-7257278e32ee';
update public.profiles set role='admin' where id='e3250000-0000-4000-8000-000000000001';
update public.profiles set role='staff' where id='e3250000-0000-4000-8000-000000000002';
select throws_ok($$update public.profiles set role='superadmin' where id='e3250000-0000-4000-8000-000000000001'$$,'23514',null,'only the fixed UUID may hold superadmin, even through privileged writes');
select set_config('app.role_change','',true);
select set_config('app.username_assignment','allowed',true);
select throws_ok($$update public.profiles set username='notrodrigo' where id='5d97d998-572b-4f8f-b057-7257278e32ee'$$,'23514',null,'superadmin identity remains rodrigo');
select set_config('app.username_assignment','',true);
insert into public.listings(id,owner_id,title,status,reviewer_id,review_started_at) values
 ('e3260000-0000-4000-8000-000000000001','5d97d998-572b-4f8f-b057-7257278e32ee','Super own submitted','submitted',null,null),
 ('e3260000-0000-4000-8000-000000000002','e3250000-0000-4000-8000-000000000001','Admin own review','in_review','e3250000-0000-4000-8000-000000000001',now()),
 ('e3260000-0000-4000-8000-000000000003','e3250000-0000-4000-8000-000000000002','Staff own review','in_review','e3250000-0000-4000-8000-000000000002',now()),
 ('e3260000-0000-4000-8000-000000000004','e3250000-0000-4000-8000-000000000001','Admin legacy approved','approved',null,null),
 ('e3260000-0000-4000-8000-000000000005','5d97d998-572b-4f8f-b057-7257278e32ee','Super legacy approved','approved',null,null);
insert into public.listing_submissions(listing_id,submitted_by,attest_owner_authorized,attest_information_truthful,attest_modifications_and_issues_disclosed,attest_legal_documentation,attestation_version)
select id,owner_id,true,true,true,true,'2026-07-20-v1' from public.listings where id::text like 'e3260000-%';
insert into public.listing_review_decisions(submission_id,listing_id,reviewer_id,decision)
select s.id,s.listing_id,'e3250000-0000-4000-8000-000000000001','approved' from public.listing_submissions s where s.listing_id in ('e3260000-0000-4000-8000-000000000004','e3260000-0000-4000-8000-000000000005');
set local role authenticated;
select set_config('request.jwt.claim.sub','e3250000-0000-4000-8000-000000000001',true);
select is(public.set_user_role('5d97d998-572b-4f8f-b057-7257278e32ee','superadmin','Try assignment')->>'code','FORBIDDEN','admin cannot assign superadmin');
select is(public.set_user_role('5d97d998-572b-4f8f-b057-7257278e32ee','user','Try demotion')->>'code','FORBIDDEN','admin cannot demote superadmin');
select is((select conflict_code from public.decide_listing_review('e3260000-0000-4000-8000-000000000002','approved')),'own_listing','admin cannot approve own');
select set_config('request.jwt.claim.sub','e3250000-0000-4000-8000-000000000002',true);
select is((select conflict_code from public.decide_listing_review('e3260000-0000-4000-8000-000000000003','approved')),'own_listing','staff cannot approve own');
select is(public.set_user_role('5d97d998-572b-4f8f-b057-7257278e32ee','superadmin','Try assignment')->>'code','FORBIDDEN','staff cannot assign superadmin');
select set_config('request.jwt.claim.sub','5d97d998-572b-4f8f-b057-7257278e32ee',true);
select ok(public.is_superadmin() and public.is_admin() and public.is_staff(),'superadmin inherits staff/admin access');
select is(public.list_users_with_roles('',0)->>'ok','true','superadmin retains admin directory');
select is(public.get_seller_program_settings()->>'ok','true','superadmin retains admin program settings');
select is(public.set_user_role('e3250000-0000-4000-8000-000000000002','superadmin','Try assignment')->>'code','FORBIDDEN','even superadmin cannot assign the role to another UUID');
select is((select success from public.claim_listing_for_review('e3260000-0000-4000-8000-000000000001')),true,'superadmin can claim own submitted listing');
select is((select success from public.decide_listing_review('e3260000-0000-4000-8000-000000000001','approved')),true,'superadmin can approve and publish own');
select is((select status::text from public.listings where id='e3260000-0000-4000-8000-000000000001'),'published','own listing published');
select is((select review_note from public.listing_status_history where listing_id='e3260000-0000-4000-8000-000000000001' and to_status='published'),'autoaprobado por superadmin','self approval labeled in history');
select is((select actor_id from public.listing_status_history where listing_id='e3260000-0000-4000-8000-000000000001' and to_status='published'),'5d97d998-572b-4f8f-b057-7257278e32ee'::uuid,'history preserves real actor');
select is((select success from public.decide_listing_review('e3260000-0000-4000-8000-000000000002','approved')),true,'superadmin can resolve another reviewer assignment');
select is((select review_note from public.listing_status_history where listing_id='e3260000-0000-4000-8000-000000000002' and to_status='published'),null::text,'independent review is not labeled self approved');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','e3250000-0000-4000-8000-000000000001',true);
select is(public.get_editorial_admin_state()->>'ok','true','test admin reads Editorial without membership');
select ok(public.get_home_editorial_selection() ? 'weekly','admin can load the public selection');
select ok(public.get_listing_quality_settings() ? 'weights','admin reads scoring settings');
select is(public.list_seller_applications()->>'ok','true','admin retains seller queue');
select is(public.get_seller_invite_stats()->>'ok','true','admin retains invite metrics');
select is(public.list_profile_moderation()->>'ok','true','admin retains profile moderation');
select ok(exists(select 1 from public.listing_submissions where listing_id='e3260000-0000-4000-8000-000000000001'),'admin sees other owners'' submissions through RLS');
select set_config('request.jwt.claim.sub','5d97d998-572b-4f8f-b057-7257278e32ee',true);
select is(public.get_editorial_admin_state()->'data'->>'canEdit','true','superadmin operates Editorial without membership');
select ok(public.get_home_editorial_selection() ? 'weekly','superadmin can load the public selection');
select ok(public.get_listing_quality_settings() ? 'weights','superadmin reads scoring settings');
select is(public.list_seller_applications()->>'ok','true','superadmin inherits seller queue');
select is(public.get_seller_invite_stats()->>'ok','true','superadmin inherits invite metrics');
select is(public.list_profile_moderation()->>'ok','true','superadmin inherits profile moderation');
select ok(exists(select 1 from public.listing_submissions where listing_id='e3260000-0000-4000-8000-000000000003'),'superadmin sees other owners'' submissions through RLS');
select is(public.update_editorial_selection((public.get_editorial_admin_state()->'data'->>'revision')::int,
 'premium',array[]::uuid[],now()+interval '1 month',now()+interval '1 month 1 day',null,null)->>'ok','true','superadmin can write Editorial without membership');
select set_config('request.jwt.claim.sub','e3250000-0000-4000-8000-000000000002',true);
select is(public.get_editorial_admin_state()->>'code','FORBIDDEN','staff cannot load admin Editorial');
select is(public.update_editorial_selection(0,null,null,null,null,null,null)->>'code','FORBIDDEN','staff cannot change Editorial');
select ok(public.get_home_editorial_selection() ? 'weekly','staff can load the public selection');
reset role;
select ok(not has_function_privilege('authenticated','public.transition_listing(uuid,public.listing_status)','EXECUTE'),'legacy transition cannot bypass review');
select * from finish();
rollback;
