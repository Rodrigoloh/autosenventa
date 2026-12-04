begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
  username || '@example.test', 'x', now(), '{}', jsonb_build_object('username', username), now(), now()
from (values
  ('e4000000-0000-4000-8000-000000000001'::uuid, 'reviewownstaff'),
  ('e4000000-0000-4000-8000-000000000002'::uuid, 'reviewownadmin')
) as users(id, username);

select set_config('app.role_change', 'allowed', true);
update public.profiles set role = 'staff' where id = 'e4000000-0000-4000-8000-000000000001';
update public.profiles set role = 'admin' where id = 'e4000000-0000-4000-8000-000000000002';
select set_config('app.role_change', '', true);

insert into public.listings (id, owner_id, title, status, reviewer_id, review_started_at)
values
  ('e4100000-0000-4000-8000-000000000001', 'e4000000-0000-4000-8000-000000000001', 'Staff submitted', 'submitted', null, null),
  ('e4100000-0000-4000-8000-000000000002', 'e4000000-0000-4000-8000-000000000001', 'Staff legacy review', 'in_review', 'e4000000-0000-4000-8000-000000000001', now()),
  ('e4100000-0000-4000-8000-000000000003', 'e4000000-0000-4000-8000-000000000002', 'Admin submitted', 'submitted', null, null),
  ('e4100000-0000-4000-8000-000000000004', 'e4000000-0000-4000-8000-000000000002', 'Admin legacy review', 'in_review', 'e4000000-0000-4000-8000-000000000002', now()),
  ('e4100000-0000-4000-8000-000000000005', 'e4000000-0000-4000-8000-000000000002', 'Admin published', 'published', null, null),
  ('e4100000-0000-4000-8000-000000000006', 'e4000000-0000-4000-8000-000000000001', 'Staff draft', 'draft', null, null);

insert into public.listing_submissions
  (listing_id, submitted_by, attest_owner_authorized, attest_information_truthful, attest_modifications_and_issues_disclosed, attest_legal_documentation, attestation_version)
select id, owner_id, true, true, true, true, '2026-07-20-v1'
from public.listings where id in ('e4100000-0000-4000-8000-000000000002', 'e4100000-0000-4000-8000-000000000004', 'e4100000-0000-4000-8000-000000000005');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'e4000000-0000-4000-8000-000000000001', true);
select is((select conflict_code from public.claim_listing_for_review('e4100000-0000-4000-8000-000000000001')), 'own_listing', 'staff cannot claim own listing');
select is((select conflict_code from public.decide_listing_review('e4100000-0000-4000-8000-000000000002', 'approved')), 'own_listing', 'staff cannot approve own legacy assignment');
select is((select conflict_code from public.decide_listing_review('e4100000-0000-4000-8000-000000000002', 'rejected', 'A complete moderation reason.')), 'own_listing', 'staff cannot reject own legacy assignment');
select is_empty($$update public.listings set status = 'published' where id = 'e4100000-0000-4000-8000-000000000002' returning id$$, 'RLS blocks direct writes on own review');
select lives_ok($$update public.listings set city = 'Draft changed' where id = 'e4100000-0000-4000-8000-000000000006'$$, 'staff may edit own draft');
select is((select city from public.listings where id = 'e4100000-0000-4000-8000-000000000006'), 'Draft changed', 'draft edit persisted');

select set_config('request.jwt.claim.sub', 'e4000000-0000-4000-8000-000000000002', true);
select is((select conflict_code from public.claim_listing_for_review('e4100000-0000-4000-8000-000000000003')), 'own_listing', 'admin cannot claim own listing');
select is((select conflict_code from public.decide_listing_review('e4100000-0000-4000-8000-000000000004', 'approved')), 'own_listing', 'admin cannot approve own legacy assignment');
select is((select conflict_code from public.decide_listing_review('e4100000-0000-4000-8000-000000000004', 'rejected', 'A complete moderation reason.')), 'own_listing', 'admin cannot reject own legacy assignment');
select is((select conflict_code from public.return_listing_to_review('e4100000-0000-4000-8000-000000000005', 'A complete moderation reason.')), 'own_listing', 'admin cannot claim own listing by restarting review');
select is_empty($$update public.listings set status = 'rejected' where id = 'e4100000-0000-4000-8000-000000000004' returning id$$, 'admin cannot bypass via direct write');
select is((select success from public.claim_listing_for_review('e4100000-0000-4000-8000-000000000001')), true, 'another reviewer can claim the listing');
select is((select success from public.decide_listing_review('e4100000-0000-4000-8000-000000000002', 'approved')), true, 'an independent admin may resolve a legacy review');

reset role;
select is((select count(*) from public.listing_review_decisions where reviewer_id in ('e4000000-0000-4000-8000-000000000001', 'e4000000-0000-4000-8000-000000000002')), 1::bigint, 'only the independent review was recorded');
select is((select status::text from public.listings where id = 'e4100000-0000-4000-8000-000000000005'), 'published', 'blocked return did not alter publication');
select * from finish();
rollback;
