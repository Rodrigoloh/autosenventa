begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select id,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',username||'@example.test','x',now(),'{}',jsonb_build_object('username',username),now(),now()
from(values
 ('e5000000-0000-4000-8000-000000000001'::uuid,'sellerapply'),
 ('e5000000-0000-4000-8000-000000000002'::uuid,'sellermoderator'),
 ('e5000000-0000-4000-8000-000000000003'::uuid,'sellerinvited'),
 ('e5000000-0000-4000-8000-000000000004'::uuid,'selleroutsider')
) users(id,username);
select set_config('app.role_change','allowed',true);
update public.profiles set role='staff' where id='e5000000-0000-4000-8000-000000000002';
select set_config('app.role_change','',true);
insert into storage.objects(bucket_id,name) values
 ('seller-applications','e5000000-0000-4000-8000-000000000001/application.webp');
update seller_access_private.settings set enabled=true, active_limit=1, weekly_limit=1, registration_limit=1, message_limit=1;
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
insert into seller_test_values values ('application',public.apply_to_sell('Mazda','MX-5',1990,'Puebla','Texto suficiente para solicitar acceso.','e5000000-0000-4000-8000-000000000001/application.webp')->'data'->>'id');
select is(public.get_my_seller_access()->'data'->'application'->>'status','pending','application created');
select is(public.apply_to_sell('Mazda','MX-5',1990,'Puebla','Texto suficiente para solicitar acceso.','e5000000-0000-4000-8000-000000000001/application.webp')->>'code','PENDING','only one pending application permitted');
select set_config('request.jwt.claim.sub','e5000000-0000-4000-8000-000000000002',true);
select is(jsonb_array_length(public.list_seller_applications()->'data'->'items'),1,'staff reads pending applicant');
select is(public.review_seller_application((select value::uuid from seller_test_values where entry='application'),'approved',null)->'data'->>'status','approved','staff approves');
select is(public.review_seller_application((select value::uuid from seller_test_values where entry='application'),'rejected','Motivo completo')->>'code','CONFLICT','decision is final');
select is(public.get_founding_seller('sellerapply'),true,'early approved staff applicant receives badge');
select set_config('request.jwt.claim.sub','e5000000-0000-4000-8000-000000000001',true);
with code as (select public.issue_seller_invites()->'data' as results)
insert into seller_test_values select 'code',results->0->>'code' from code;
select is(jsonb_array_length(public.get_my_seller_invites()->'data'),3,'three invites are issued');
select is(public.get_my_seller_invites()->'data'->0->>'code',null::text,'plaintext codes are never returned again');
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
select * from finish();
rollback;
