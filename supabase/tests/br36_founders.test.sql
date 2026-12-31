begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_user_meta_data) values
 ('5d97d998-572b-4f8f-b057-7257278e32ee','authenticated','authenticated','br36root@example.test','x',now(),'{"username":"rodrigo"}') on conflict(id) do nothing;
insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_user_meta_data)
select ('e3600000-0000-4000-8000-00000000000'||n)::uuid,'authenticated','authenticated','br36user'||n||'@example.test','x',
 case when n<>4 then now() end,jsonb_build_object('username','br36user'||n) from generate_series(1,4) n;
select set_config('app.role_change','allowed',true);
update public.profiles set role='superadmin' where id='5d97d998-572b-4f8f-b057-7257278e32ee';
update public.profiles set role='admin' where id='e3600000-0000-4000-8000-000000000001';
select set_config('app.role_change','',true);
-- Isolate founder slots and invitations from prior local E2E runs until ROLLBACK.
truncate seller_access_private.invites, seller_access_private.founders;
update seller_access_private.access set founder_number=null where founder_number is not null;
update seller_access_private.settings set founder_limit=2,staff_founder_limit=1,enabled=false;
create temp table codes(k text primary key,d jsonb);
grant all on codes to authenticated;
grant select on codes to anon;
create temp table cars as select n,gen_random_uuid() id from generate_series(1,7) n;
grant select on cars to authenticated,anon;
insert into public.listings(id,owner_id,title,brand_text,status,published_at)
select id,'e3600000-0000-4000-8000-000000000002','Auto '||n,case when n=7 then 'Tst' else 'Mazda' end,
 'published',now()-make_interval(days=>n) from cars;
insert into public.listing_media(listing_id,storage_path,media_type,mime_type,file_size_bytes,width,height,uploaded_by,sort_order,is_cover)
select id,id::text||'/'||gen_random_uuid()||'.webp','image','image/webp',1024,1600,1000,'e3600000-0000-4000-8000-000000000002',1,true from cars;
insert into storage.objects(bucket_id,name) select 'listing-media',storage_path from public.listing_media where listing_id in(select id from cars);
update public.listings set year=2020,mileage_km=5000,price_mxn=500000,city='Puebla',model_text='MX-5',
 owner_description=repeat('Historia ',16),transmission='Manual',engine='2.0' where id=(select id from cars where n=4);
insert into codes select 'hero',editorial_private.hero(jsonb_build_object(
 'weekly',jsonb_build_object('listingId',(select id from cars where n=6)),
 'premium',(select jsonb_agg(jsonb_build_object('listingId',id,'source','manual') order by n desc) from cars where n in (3,5))));
select is((select jsonb_array_length(d) from codes where k='hero'),5,'five hero cards');
select is((select array_agg(n order by ord) from codes cross join lateral jsonb_array_elements(d) with ordinality a(item,ord)
 join cars on id=(item->>'id')::uuid where k='hero'),array[6,5,3,4,1],'weekly, pinned order, score, recency');
select is((select d#>>'{3,labelType}' from codes where k='hero'),'fill','fill has no editorial badge');
select is((select d#>>'{0,cover,width}' from codes where k='hero'),'1600','cover dimensions');
select is(jsonb_array_length(public.get_home_editorial_selection()->'hero'),5,'public home fills below minimum score');

set local role authenticated;
select set_config('request.jwt.claim.sub','e3600000-0000-4000-8000-000000000001',true);
select ok(not has_function_privilege('anon','public.get_invite_example_listing()','EXECUTE'),'anonymous cannot read staff setting');
select is(public.set_invite_example_listing(null)->>'ok','true','clear example');
select is(public.get_invite_example_listing(),'{"ok":true,"data":null}'::jsonb,'no example selected');
select is(public.set_invite_example_listing((select id from cars where n=7))->>'code','INVALID_LISTING','Tst rejected');
select is(public.set_invite_example_listing((select id from cars where n=1))->>'ok','true','published example');
select is(public.issue_invite('staff_founder')->>'code','FORBIDDEN','admin cannot issue EF');
select is(public.issue_invite('seller',repeat('x',41))->>'code','INVALID','40 character limit');
select is(public.next_invite_number('seller_founder')#>>'{data,folio}','VF-01','preview does not reserve');
insert into codes values('one',public.issue_invite('seller_founder','Porsche 924','Privado','https://m.me/privado','555','Nota privada')->'data');
insert into codes values('two',public.issue_invite('seller_founder')->'data');
select is((select d->>'folio' from codes where k='one'),'VF-01','first reserved');
select is((select d->>'folio' from codes where k='two'),'VF-02','next reserved');
select is(public.issue_invite('seller_founder')->>'code','FOUNDER_LIMIT_REACHED','cap');
select is(public.manage_invite((select (d->>'id')::uuid from codes where k='two'),'revoke')->>'ok','true','revoke');
select is(public.next_invite_number('seller_founder')#>>'{data,folio}','VF-02','revoke releases number');
insert into codes values('renew',public.manage_invite((select (d->>'id')::uuid from codes where k='one'),'resend',now()+interval '20 days')->'data');
select is((select d-'expiresAt' from codes where k='renew'),(select d-'expiresAt' from codes where k='one'),'resend keeps code and number');
select is((select (d->>'expiresAt')::timestamptz from codes where k='renew'),now()+interval '20 days','new expiration');
select set_config('request.jwt.claim.sub','5d97d998-572b-4f8f-b057-7257278e32ee',true);
select is(public.issue_invite('staff_founder','Porsche')->>'code','INVALID','EF cannot have a car');
insert into codes values('ef',public.issue_invite('staff_founder')->'data');
select is((select d->>'folio' from codes where k='ef'),'EF-01','independent series');
select is(public.issue_invite('staff_founder')->>'code','FOUNDER_LIMIT_REACHED','EF cap');
select set_config('request.jwt.claim.sub','',true);
set local role anon;
select is(public.get_invite_preview('bad'),public.get_invite_preview(repeat('0',48)),'uniform invalid state');
select is(public.get_invite_preview((select d->>'code' from codes where k='two'))->>'status','invalid','revoked');
select is(public.get_invite_preview(d->>'code')-array['status','carLabel','type','expiresAt','founderSeries','founderNumber','redeemedByMe','exampleListing'],
 '{}'::jsonb,'public fields only') from codes where k='one';
select is(public.get_invite_preview(d->>'code')#>>'{exampleListing,id}',(select id::text from cars where n=1),'public card') from codes where k='one';
select is(public.get_invite_preview(d->>'code')->>'carLabel','Porsche 924','public label') from codes where k='one';
reset role;
select ok((select opened_at is not null from seller_access_private.invites where car_label='Porsche 924'),'opening recorded');
update seller_access_private.invites set opened_at=now()-interval '1 hour' where car_label='Porsche 924';
select is(public.get_invite_preview(d->>'code')->>'status','valid','valid preview') from codes where k='one';
select is((select opened_at from seller_access_private.invites where car_label='Porsche 924'),now()-interval '1 hour','first opening retained');
set local role authenticated;
select set_config('request.jwt.claim.sub','e3600000-0000-4000-8000-000000000004',true);
select is(public.redeem_seller_invite(d->>'code')->>'code','EMAIL_UNCONFIRMED','confirmed email required') from codes where k='one';
select set_config('request.jwt.claim.sub','e3600000-0000-4000-8000-000000000002',true);
select is(public.list_invites()->>'code','FORBIDDEN','private tracking');
select is(public.get_invite_example_listing()->>'code','FORBIDDEN','seller cannot read staff setting');
select is(public.issue_seller_invites()->>'code','FORBIDDEN','legacy endpoint restricted');
select is(public.redeem_seller_invite(d->>'code')#>>'{data,source}','invite','seller access') from codes where k='one';
select is(public.redeem_seller_invite(d->>'code')->>'ok','true','VF retry') from codes where k='one';
select is(public.get_invite_preview(d->>'code')->>'redeemedByMe','true','same user') from codes where k='one';
select is(public.get_founder_badge('br36user2')->>'label','Vendedor fundador No. 01','seller label');
select set_config('request.jwt.claim.sub','e3600000-0000-4000-8000-000000000003',true);
select is(public.get_invite_preview(d->>'code')->>'status','used','used for others') from codes where k='one';
select is(public.redeem_seller_invite(d->>'code')->>'ok','true','staff redemption') from codes where k='ef';
select is(public.redeem_seller_invite(d->>'code')->>'ok','true','EF retry') from codes where k='ef';
select is(public.current_role()::text,'staff','only staff');
select is(public.get_invite_example_listing()#>>'{data,id}',(select id::text from cars where n=1),'staff reads earlier admin selection');
select is(public.get_invite_example_listing()->'data',public.get_invite_preview(d->>'code')->'exampleListing',
 'staff and preview use the same public card') from codes where k='one';
select is(public.get_founder_badge('br36user3')->>'label','Equipo fundador No. 01','staff label');
select ok(exists(select from jsonb_array_elements(public.list_invites()#>'{data,items}') j
 where j->>'status'='aceptada' and j->>'inviteeName'='Privado' and j->>'phone'='555'),'staff tracking');
select set_config('request.jwt.claim.sub','e3600000-0000-4000-8000-000000000001',true);
select is(public.manage_invite((d->>'id')::uuid,'revoke')->>'code','CONFLICT','redeemed immutable') from codes where k='one';
insert into codes values('ordinary',public.issue_invite('seller')->'data');
select is(public.request_invite_renewal(d->>'code')->>'code','INVALID_INVITE','active invite') from codes where k='ordinary';
insert into codes values('old',public.issue_invite('seller_founder')->'data');
reset role;
update seller_access_private.invites set issued_at=now()-interval '3 days',expires_at=now()-interval '1 day'
 where id=(select (d->>'id')::uuid from codes where k='old');
select is(public.get_invite_preview(d->>'code')->>'status','expired','expired') from codes where k='old';
update seller_access_private.invites set issued_at=now()-interval '3 days',expires_at=now()-interval '1 day'
 where id=(select (d->>'id')::uuid from codes where k='ordinary');
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select is(public.request_invite_renewal('bad')->>'code','INVALID_INVITE','malformed code');
select is(public.request_invite_renewal(d->>'code')->>'code','INVALID_INVITE','revoked or redeemed') from codes where k in ('one','two');
select is(public.request_invite_renewal(d->>'code')->>'ok','true','expired renewal') from codes where k in ('ordinary','old');
select is(public.request_invite_renewal(d->>'code')->>'ok','true','repeat renewal') from codes where k='old';
select is(public.get_invite_preview(d->>'code')->>'status','expired','request does not extend expiry') from codes where k='old';
reset role;
select set_config('request.jwt.claim.sub','e3600000-0000-4000-8000-000000000001',true);
select ok(exists(select from jsonb_array_elements(public.list_invites()#>'{data,items}') j
  where j->>'id'=d->>'id' and j->>'status'='Pidió otra' and j->>'renewalRequestedAt' is not null),'staff sees renewal') from codes where k='old';
select is(public.manage_invite((d->>'id')::uuid,'resend')->>'ok','true','resend requested invite') from codes where k='ordinary';
select ok(renewal_requested_at is null,'resend clears renewal') from seller_access_private.invites where id=(select (d->>'id')::uuid from codes where k='ordinary');
select is(public.issue_invite('seller_founder')#>>'{data,folio}','VF-02','reuse after expiry but not after redemption');
select is(public.manage_invite((d->>'id')::uuid,'resend')->>'code','NUMBER_UNAVAILABLE','cannot double book') from codes where k='old';
select is(public.issue_invite('seller')#>>'{data,folio}',null,'ordinary invite has no number');
update public.listings set brand_text='Tst' where id=(select id from cars where n=1);
select is(public.get_invite_example_listing(),'{"ok":true,"data":null}'::jsonb,'previously selected example is revalidated');
select * from finish();
rollback;
