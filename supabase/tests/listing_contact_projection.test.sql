begin;
create extension if not exists pgtap with schema extensions;
select plan(4);
insert into auth.users(id,email,raw_user_meta_data)
 values('e1020000-0000-4000-8000-000000000001','contact-test@example.test','{"username":"contacttest"}');
insert into public.listings(id,owner_id,title,status,published_at) values
 ('e1020000-0000-4000-8000-000000000002','e1020000-0000-4000-8000-000000000001','Contact test','published',now()),
 ('e1020000-0000-4000-8000-000000000003','e1020000-0000-4000-8000-000000000001','Paused test','paused',now());
insert into public.listing_contact_settings(listing_id,enabled) values ('e1020000-0000-4000-8000-000000000003',true);
select ok(not has_table_privilege('authenticated','public.listing_contact_settings','UPDATE'),'clients cannot enable contact directly');
set local role anon;
select is((select "contactAvailable" from public.get_public_listing('e1020000-0000-4000-8000-000000000002')),false,'new listing contact is closed');
select is((select count(*) from public.get_public_listing('e1020000-0000-4000-8000-000000000003')),0::bigint,'paused opt-in stays private');
reset role;
insert into public.listing_contact_settings(listing_id,enabled) values ('e1020000-0000-4000-8000-000000000002',true);
set local role anon;
select is((select "contactAvailable" from public.get_public_listing('e1020000-0000-4000-8000-000000000002')),true,'published opt-in is public');
select * from finish();
rollback;
