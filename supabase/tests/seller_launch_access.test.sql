begin;
create extension if not exists pgtap with schema extensions;
select plan(48);

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select id,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',username||'@example.test','x',now(),'{}',jsonb_build_object('username',username),now(),now()
from(values
 ('e5000000-0000-4000-8000-000000000001'::uuid,'sellerapply'),
 ('e5000000-0000-4000-8000-000000000002'::uuid,'sellermoderator'),
 ('e5000000-0000-4000-8000-000000000003'::uuid,'sellerinvited'),
 ('e5000000-0000-4000-8000-000000000004'::uuid,'selleroutsider'),
 ('e5000000-0000-4000-8000-000000000005'::uuid,'sellermodonly')
) users(id,username);
select set_config('app.role_change','allowed',true);
update public.profiles set role='admin' where id='e5000000-0000-4000-8000-000000000002';
update public.profiles set role='staff' where id='e5000000-0000-4000-8000-000000000005';
select set_config('app.role_change','',true);
insert into storage.objects(bucket_id,name) values
 ('seller-applications','e5000000-0000-4000-8000-000000000001/application.webp');
-- Isolate founder slots and invitations from prior local E2E runs until ROLLBACK.
truncate seller_access_private.invites, seller_access_private.founders;
update seller_access_private.access set founder_number=null where founder_number is not null;
update seller_access_private.settings set founder_limit=1, enabled=true, active_limit=1, weekly_limit=1, registration_limit=1, message_limit=1;
truncate seller_access_private.first_publications;
create temp table seller_test_values (entry text primary key, value text);
grant all on seller_test_values to authenticated;

select ok(not has_schema_privilege('authenticated','seller_access_private','USAGE'),'internal schema is inaccessible');
select ok(not has_function_privilege('anon','public.get_my_seller_access()','EXECUTE'),'anon cannot read private program');
select ok(not has_function_privilege('authenticated','public.consume_seller_signup_rate(text)','EXECUTE'),'clients cannot consume registration quota directly');
select is(public.consume_seller_signup_rate(repeat('a',64)),true,'first signup within configured rate');
select is(public.consume_seller_signup_rate(repeat('a',64)),false,'registration rate is enforced');

set local role authenticated;
select set_config('request.jwt.claim.sub','e5000000-0000-4000-8000-000000000001',true);
select is(public.get_my_seller_access()->'data'->>'canCreateListing','false','unapproved user has no seller access');
select throws_ok($$insert into public.listings(owner_id,title) values ('e5000000-0000-4000-8000-000000000001','Blocked')$$,'P0001','SELLER_ACCESS_REQUIRED','unapproved user cannot create draft through Data API');
select is(public.list_seller_applications()->>'code','FORBIDDEN','applicant cannot browse the queue');
select is(public.apply_to_sell('Mazda','MX-5',1990,'Puebla','Texto suficiente para solicitar acceso.','e5000000-0000-4000-8000-000000000001/application.webp','99999')->>'code','INVALID','unknown municipality rejected');
insert into seller_test_values values ('application',public.apply_to_sell('Mazda','MX-5',1990,'Puebla','Texto suficiente para solicitar acceso.','e5000000-0000-4000-8000-000000000001/application.webp','21114')->'data'->>'id');
select is(public.get_my_seller_access()->'data'->'application'->>'status','pending','application created');
select is(public.apply_to_sell('Mazda','MX-5',1990,'Puebla','Texto suficiente para solicitar acceso.','e5000000-0000-4000-8000-000000000001/application.webp')->>'code','PENDING','only one pending application permitted');
select set_config('request.jwt.claim.sub','e5000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claim.sub','e5000000-0000-4000-8000-000000000005',true);
select is(public.list_seller_applications()->>'code','FORBIDDEN','moderator cannot browse seller applications');
select is(public.review_seller_application((select value::uuid from seller_test_values where entry='application'),'approved','Motivo')->>'code','FORBIDDEN','moderator cannot approve seller applications');
select is(public.get_seller_invite_stats()->>'code','FORBIDDEN','moderator cannot see invite stats');
select set_config('request.jwt.claim.sub','e5000000-0000-4000-8000-000000000002',true);
select ok((public.list_seller_applications()#>'{data,items,0}') @> '{"municipalityId":"21114","city":"Puebla, Puebla"}'::jsonb,'queue uses official municipality');
select is(jsonb_array_length(public.list_seller_applications()->'data'->'items'),1,'admin reads pending applicant');
select is(public.review_seller_application((select value::uuid from seller_test_values where entry='application'),'approved','')->>'code','INVALID','approval requires a reason');
select is(public.review_seller_application((select value::uuid from seller_test_values where entry='application'),'rejected','Corto')->>'code','INVALID','rejection requires a detailed reason');
select is(public.review_seller_application((select value::uuid from seller_test_values where entry='application'),'approved','Documentacion consistente')->'data'->>'status','approved','admin approves');
select is(public.review_seller_application((select value::uuid from seller_test_values where entry='application'),'rejected','Motivo completo')->>'code','CONFLICT','decision is final');
select is(public.get_founding_seller('sellerapply'),true,'early approved applicant receives badge');
select is(public.list_seller_applications('approved')->'data'->'items'->0->>'reason','Documentacion consistente','approval reason is recorded');
select is(public.get_seller_invite_stats()->>'ok','true','admin can read invite totals');
with code as (select public.issue_seller_invites()->'data' as results)
insert into seller_test_values select 'code',results->0->>'code' from code;
select is(jsonb_array_length(public.get_my_seller_invites()->'data'),3,'three invites are issued');
select ok(exists(select 1 from jsonb_array_elements(public.get_my_seller_invites()->'data') i where i->>'code'=(select value from seller_test_values where entry='code')),'owner can recover a current unused code');
select is(jsonb_array_length(public.issue_seller_invites()->'data'),0,'cannot issue more than configured allowance');
select set_config('request.jwt.claim.sub','e5000000-0000-4000-8000-000000000003',true);
select is(public.redeem_seller_invite((select value from seller_test_values where entry='code'))->'data'->>'source','invite','invited owner gains access');
select is(public.redeem_seller_invite((select value from seller_test_values where entry='code'))->>'ok','true','same user can retry redemption');
select is(public.get_founding_seller('sellerinvited'),false,'redeeming invitation does not award badge');
select set_config('request.jwt.claim.sub','e5000000-0000-4000-8000-000000000004',true);
select is(public.redeem_seller_invite((select value from seller_test_values where entry='code'))->>'code','INVALID_INVITE','invitation cannot be reused by another account');

reset role;
insert into public.listings(id,owner_id,title,status) values ('e5100000-0000-4000-8000-000000000001','e5000000-0000-4000-8000-000000000001','Published fixture','published');
select throws_ok($$insert into public.listings(owner_id,title,status) values ('e5000000-0000-4000-8000-000000000001','Over active limit','submitted')$$,'P0001','SELLER_ACTIVE_LIMIT','owner cannot exceed active listing cap');
select throws_ok($$insert into public.listings(owner_id,title,status) values ('e5000000-0000-4000-8000-000000000003','Over weekly limit','published')$$,'P0001','SELLER_WEEKLY_LIMIT','publication consumes global weekly cap');
select public.create_listing_comment('e5100000-0000-4000-8000-000000000001','First message');
select throws_ok($$select public.create_listing_comment('e5100000-0000-4000-8000-000000000001','Second message')$$,'P0001','SELLER_MESSAGE_RATE_LIMITED','message rate works through the public RPC');

select ok(not has_function_privilege('anon','public.get_weekly_queue(uuid[])','EXECUTE'),'anon cannot check the queue');
update seller_access_private.invites set issued_at=now()-interval '3 days',expires_at=now()-interval '1 day'
where id=(select id from seller_access_private.invites where redeemed_at is null limit 1);
set local role authenticated;
select is(jsonb_array_length(public.get_my_seller_invites()->'data'),0,'other users cannot recover invite codes');
select set_config('request.jwt.claim.sub','e5000000-0000-4000-8000-000000000002',true);
select is((select count(*)::integer from jsonb_array_elements(public.get_my_seller_invites()->'data') i where i->>'code' is not null),1,'used and expired invitations redact their codes');
select set_config('request.jwt.claim.sub','e5000000-0000-4000-8000-000000000001',true);
reset role;
update seller_access_private.settings set active_limit=4;
select lives_ok($$insert into public.listings(id,owner_id,title,status,submitted_at) values
  ('e5100000-0000-4000-8000-000000000002','e5000000-0000-4000-8000-000000000003','First in line','submitted',now()-interval '1 minute'),
  ('e5100000-0000-4000-8000-000000000003','e5000000-0000-4000-8000-000000000001','Second in line','submitted',now())$$,
  'a full week queues submissions without rejecting them');
set local role authenticated;
select is(jsonb_array_length(public.get_weekly_queue(array[
  'e5100000-0000-4000-8000-000000000002'::uuid,'e5100000-0000-4000-8000-000000000003'::uuid
])->'data'),1,'owner cannot read someone else in the queue');
select is(public.get_weekly_queue(array['e5100000-0000-4000-8000-000000000003'::uuid])->'data'->0->>'listingId',
  'e5100000-0000-4000-8000-000000000003','owner reads their queued ID');
select ok((public.get_weekly_queue(array['e5100000-0000-4000-8000-000000000003'::uuid])->'data'->0->>'opensAt')::timestamptz >now(),
  'owner can see when their turn opens');
reset role;
select set_config('request.jwt.claim.sub','e5000000-0000-4000-8000-000000000002',true);
select ok((select success from public.claim_listing_for_review('e5100000-0000-4000-8000-000000000002')),'staff can claim a queued listing');
select ok((select success from public.claim_listing_for_review('e5100000-0000-4000-8000-000000000003')),'staff can start reviewing a later queued listing');
insert into public.listing_submissions(listing_id,submitted_by,attest_owner_authorized,attest_information_truthful,
  attest_modifications_and_issues_disclosed,attest_legal_documentation,attestation_version)
select id,owner_id,true,true,true,true,'v1' from public.listings where id in
 ('e5100000-0000-4000-8000-000000000002','e5100000-0000-4000-8000-000000000003');
select throws_ok($$select * from public.decide_listing_review('e5100000-0000-4000-8000-000000000002','approved')$$,
  'P0001','SELLER_WEEKLY_LIMIT','staff cannot publish until there is a slot');
update seller_access_private.first_publications set published_at=now()-interval '7 days';
select throws_ok($$select * from public.decide_listing_review('e5100000-0000-4000-8000-000000000003','approved')$$,
  'P0001','SELLER_WEEKLY_QUEUE_ORDER','staff cannot skip the oldest queued listing');
select ok((select success from public.decide_listing_review('e5100000-0000-4000-8000-000000000002','approved')),
  'staff can publish the oldest queued listing when a slot opens');
select is((select count(*)::integer from seller_access_private.weekly_queue where listing_id='e5100000-0000-4000-8000-000000000002'),
  0,'publication clears the queue entry');
select ok((select success from public.decide_listing_review('e5100000-0000-4000-8000-000000000003','changes_requested','Completa los detalles sobre el auto.')),
  'staff can request changes even when the quota is full');
select is((select count(*)::integer from seller_access_private.weekly_queue),0,'removes listings when they leave review');

select * from finish();
rollback;
