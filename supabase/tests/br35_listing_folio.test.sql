begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users(id,email,raw_user_meta_data)
values ('fe350000-0000-4000-8000-000000000001','br35@example.test','{"username":"catalogbr35"}'),
       ('fe350000-0000-4000-8000-000000000002','staff-br35@example.test','{"username":"staffbr35"}');
select set_config('app.role_change','allowed',true);
update public.profiles set role='staff' where id='fe350000-0000-4000-8000-000000000002';

insert into public.listings(id,owner_id,brand_text,model_text,year,mileage_km,price_mxn,city,state_region,transmission,owner_description,has_known_issues,has_modifications,body_style)
values ('fe351000-0000-4000-8000-000000000001','fe350000-0000-4000-8000-000000000001','Mazda','MX-5',2020,100,500000,'Monterrey','Nuevo León','Manual',repeat('a',120),false,false,'Convertible');
insert into storage.objects(bucket_id,name)
select 'listing-media','fe351000-0000-4000-8000-000000000001/'||gen_random_uuid()||'.jpg' from generate_series(1,6) n;
insert into public.listing_media(listing_id,storage_path,media_type,mime_type,file_size_bytes,width,height,uploaded_by,sort_order,is_cover)
select 'fe351000-0000-4000-8000-000000000001',name,'image','image/jpeg',100,1600,1200,
 'fe350000-0000-4000-8000-000000000001',(row_number() over(order by name)-1)::integer,row_number() over(order by name)=1
from storage.objects where name like 'fe351000-0000-4000-8000-000000000001/%';

set local role authenticated;
select set_config('request.jwt.claim.sub','fe350000-0000-4000-8000-000000000001',true);
select is((select folio from public.listings where id='fe351000-0000-4000-8000-000000000001'),null::text,'draft has no folio');
select throws_ok($$update public.listings set folio='DRVN-99999' where id='fe351000-0000-4000-8000-000000000001'$$,
 '23514','Listing folio cannot be set directly','owner cannot choose a folio');
select ok((select success from public.submit_listing_for_review('fe351000-0000-4000-8000-000000000001',true,true,true,true,'2026-07-20-v1')),'owner submits through the existing RPC');
select matches((select folio from public.listings where id='fe351000-0000-4000-8000-000000000001'),'^DRVN-[0-9]{4,}$','owner can read the assigned folio');
reset role;

create temp table issued_folio as select folio from public.listings where id='fe351000-0000-4000-8000-000000000001';
select set_config('request.jwt.claim.sub','fe350000-0000-4000-8000-000000000002',true);
set local role authenticated;
select is(
 (select item->>'folio' from jsonb_array_elements(public.get_staff_dashboard()->'data'->'oldestPending') item
  where item->>'listingId'='fe351000-0000-4000-8000-000000000001'),
 (select folio from public.listings where id='fe351000-0000-4000-8000-000000000001'),
 'staff queue exposes the folio');
reset role;
select set_config('request.jwt.claim.sub','',true);
select is((select count(*) from public.get_public_listing('fe351000-0000-4000-8000-000000000001')),0::bigint,'public lookup hides submitted listing');

select set_config('app.status_transition','allowed',true);
update public.listings set status='changes_requested' where id='fe351000-0000-4000-8000-000000000001';
update public.listings set status='submitted' where id='fe351000-0000-4000-8000-000000000001';
select is((select folio from public.listings where id='fe351000-0000-4000-8000-000000000001'),(select folio from issued_folio),'resubmission keeps the original folio');
select throws_ok($$update public.listings set folio=null where id='fe351000-0000-4000-8000-000000000001'$$,
 '23514','Listing folio cannot be set directly','allocated folio cannot be cleared');
update public.listings set status='published' where id='fe351000-0000-4000-8000-000000000001';
select is((select folio from public.get_public_listing('fe351000-0000-4000-8000-000000000001')),(select folio from issued_folio),'public detail projects the folio');
select is((select public.get_marketplace_catalog(jsonb_build_object('q',lower(folio)),'newest',1,10)->'ids' from issued_folio),
 '["fe351000-0000-4000-8000-000000000001"]'::jsonb,'numbered catalog finds a case-insensitive full folio');
select is((select public.get_marketplace_catalog(jsonb_build_object('q',substr(folio,6)),'newest',1,10,null,null)->'ids' from issued_folio),
 '["fe351000-0000-4000-8000-000000000001"]'::jsonb,'cursor catalog finds bare folio digits');
select is((select public.get_marketplace_total(jsonb_build_object('q',substr(folio,6))) from issued_folio),
 1::bigint,'catalog total finds the same bare folio');

insert into public.listings(id,owner_id,status)
values ('fe351000-0000-4000-8000-000000000002','fe350000-0000-4000-8000-000000000001','submitted');
create temp table removed_folio as select folio from public.listings where id='fe351000-0000-4000-8000-000000000002';
delete from public.listings where id='fe351000-0000-4000-8000-000000000002';
insert into public.listings(id,owner_id,status)
values ('fe351000-0000-4000-8000-000000000003','fe350000-0000-4000-8000-000000000001','submitted');
select cmp_ok((select substr(folio,6)::bigint from public.listings where id='fe351000-0000-4000-8000-000000000003'),'>',
 (select substr(folio,6)::bigint from removed_folio),'deletion never recycles a folio');

insert into public.listings(id,owner_id,status,variant,year,price_mxn,body_style,municipality_id,published_at)
select ('fe352000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
 'fe350000-0000-4000-8000-000000000001','published','BR35 radius fixture',2020,400000,style,municipality,
 '2026-01-01'::timestamptz + n*interval '1 day'
from (values (1,'19039','Convertible'),(2,'19039','SUV'),
 (3,'14039','SUV'),(4,'21114','SUV'),(5,'22014','SUV')) items(n,municipality,style);

create temp table br35_geo as
select '{"q":"br35 radius fixture","location":{"municipalityId":"19039","radiusKm":50},"year_min":2020,"year_max":2020,"price_min":400000,"price_max":400000,"style":["Convertible","SUV"]}'::jsonb filters;
select is((select public.get_marketplace_total(filters - 'location') from br35_geo),5::bigint,'all cities match without the radius');
select is((select public.get_marketplace_total(filters) from br35_geo),2::bigint,'Monterrey 50 km excludes Guadalajara, Puebla and Querétaro');
select is((select public.get_marketplace_catalog(filters,'newest',1,10)->'ids' from br35_geo),
 '["fe352000-0000-4000-8000-000000000002","fe352000-0000-4000-8000-000000000001"]'::jsonb,'numbered catalog combines location, ranges and styles');
with first_page as (
 select filters,public.get_marketplace_catalog(filters,'newest',1,1,null,null) page from br35_geo
), second_page as (
 select public.get_marketplace_catalog(filters,'newest',1,1,
 (page->'nextCursor'->>'after_published_at')::timestamptz,(page->'nextCursor'->>'after_id')::uuid) page from first_page
)
select is((select jsonb_build_array(page->'ids',page->'total') from second_page),
 '[["fe352000-0000-4000-8000-000000000001"],2]'::jsonb,'cursor keeps all filters and agrees with total');

select * from finish();
rollback;
