begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users(id,email,raw_user_meta_data)
values ('fe350000-0000-4000-8000-000000000091','state-br35@example.test','{"username":"statebr35"}');

create temp table state_fixture as
select ('fe353000-0000-4000-8000-' || lpad(id,12,'0'))::uuid as listing_id,
       id as municipality_id, left(id,2) as state_id
from marketplace_geo.municipalities
where left(id,2) in ('09','19') or id in ('14039','15057');

insert into public.listings(id,owner_id,status,variant,year,price_mxn,body_style,municipality_id,published_at)
select listing_id,'fe350000-0000-4000-8000-000000000091','published','BR35 statewide fixture',2020,
       case when municipality_id='09002' then 600000 else 400000 end,
       case when municipality_id='09003' then 'Pickup' when right(municipality_id,1)::int % 2=0 then 'SUV' else 'Convertible' end,
       municipality_id,'2026-01-01'::timestamptz
from state_fixture;

insert into public.listings(id,owner_id,status,variant)
values ('fe353000-0000-4000-8000-000000000001','fe350000-0000-4000-8000-000000000091','published','BR35 statewide fixture');

create temp table state_cases as
select state_id, expected_count,
       jsonb_build_object('q','br35 statewide fixture','location',jsonb_build_object('stateId',state_id)) as filters
from (values ('09',16),('19',51)) regions(state_id,expected_count);

select is(public.get_marketplace_total(filters),expected_count::bigint,
  'state total includes each municipality and excludes all other states: ' || state_id)
from state_cases;

with pages as (
  select c.state_id,n,public.get_marketplace_catalog(filters,'newest',n,50) as response
  from state_cases c
  cross join lateral generate_series(1,(expected_count+49)/50) n
)
select is(
  array(select a.id::uuid from pages p cross join lateral jsonb_array_elements_text(p.response->'ids') a(id)
        where p.state_id=c.state_id order by a.id::uuid),
  array(select f.listing_id from state_fixture f where f.state_id=c.state_id order by f.listing_id),
  'numbered catalog returns exactly the in-state listings: ' || c.state_id)
from state_cases c;

select is(public.get_marketplace_catalog(filters,'newest',1,50)->'distanceKm','{}'::jsonb,
  'state has no radius or distance: ' || state_id)
from state_cases;

create temp table filtered_case as
select filters || '{"year_min":2020,"year_max":2020,"price_min":400000,"price_max":500000,"style":["Convertible","SUV"]}'::jsonb as filters
from state_cases where state_id='09';

select is((select public.get_marketplace_total(filters) from filtered_case),14::bigint,
  'state combines with both free ranges and multiple styles');

create temp table state_cursor_pages as
with recursive pages as (
  select filters,1 as n,public.get_marketplace_catalog(filters,'newest',1,4,null,null) as response
  from filtered_case
  union all
  select filters,n+1,public.get_marketplace_catalog(filters,'newest',1,4,
    (response->'nextCursor'->>'after_published_at')::timestamptz,
    (response->'nextCursor'->>'after_id')::uuid)
  from pages where response->'nextCursor' <> 'null'::jsonb and n<6
)
select n,response from pages;

select is(
 (select array_agg(a.id::uuid order by p.n,a.position)
  from state_cursor_pages p cross join lateral jsonb_array_elements_text(p.response->'ids') with ordinality a(id,position)),
 array(select listing_id from state_fixture where state_id='09' and municipality_id not in ('09002','09003') order by listing_id desc),
 'cursor traverses the filtered state in order without duplicated or missing IDs'
);
select ok(
 (select bool_and(response->>'total'='14' and response->'distanceKm'='{}'::jsonb) from state_cursor_pages)
 and (select response->'nextCursor'='null'::jsonb from state_cursor_pages order by n desc limit 1),
 'all cursor pages preserve the total and the last closes the cursor'
);

select is(public.get_marketplace_total('{"q":"br35 statewide fixture","location":{"stateId":19}}'),0::bigint,'numeric state ID rejected');
select is(public.get_marketplace_total('{"q":"br35 statewide fixture","location":{"stateId":"99"}}'),0::bigint,'unknown state ID rejected');
select is(public.get_marketplace_total('{"q":"br35 statewide fixture","location":{"stateId":"19","municipalityId":"19039","radiusKm":50}}'),0::bigint,
  'mixed state and radius do not fall back to radius');

select * from finish();
rollback;
