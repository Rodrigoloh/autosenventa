begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users(id,email,raw_user_meta_data)
values ('fe170000-0000-4000-8000-000000000001','catalog-facets@example.test','{"username":"catalogfacets"}');
insert into public.listings(owner_id,title,variant,status,year,price_mxn,body_style,brand_id,published_at)
select 'fe170000-0000-4000-8000-000000000001', 'BR17 facet fixture', 'BR17 facet fixture',
  state::public.listing_status, model_year, price, style, b.id, now()
from (values
  ('published',1979,249999,'Coupé',1), ('published',1980,250000,'Sedán',2),
  ('published',1989,499999,'Coupé',1), ('published',1990,500000,'Coupé',1),
  ('published',1999,999999,'Sedán',2), ('published',2000,1000000,'Coupé',1),
  ('published',2009,1999999,'Sedán',2), ('published',2010,2000000,'Coupé',1),
  ('published',2020,2000001,'Sedán',2), ('published',null,null,null,null),
  ('paused',2010,2000000,'Coupé',1)
) as fixtures(state, model_year, price, style, brand_index)
left join (select id, row_number() over (order by id) as n from public.brands) b on b.n = fixtures.brand_index;

create temporary table facet_boundaries(dimension text, buckets jsonb, expected bigint[]);
insert into facet_boundaries values
 ('budget','[{"key":"a","label":"a","max":250000},{"key":"b","label":"b","min":250000,"max":500000},{"key":"c","label":"c","min":500000,"max":1000000},{"key":"d","label":"d","min":1000000,"max":2000000},{"key":"e","label":"e","min":2000000}]',array[1,2,2,2,2]),
 ('era','[{"key":"a","label":"a","max":1980},{"key":"b","label":"b","min":1980,"max":1990},{"key":"c","label":"c","min":1990,"max":2000},{"key":"d","label":"d","min":2000,"max":2010},{"key":"e","label":"e","min":2010}]',array[1,2,2,2,2]);

select is(public.get_marketplace_total('{"q":"br17 facet fixture"}'),10::bigint,'includes missing data, excludes paused');
select is(public.get_marketplace_catalog('{"q":"br17 facet fixture"}','newest',99,3)->>'page','4','out-of-range page clamps to last page');
select is(jsonb_array_length(public.get_marketplace_catalog('{"q":"br17 facet fixture"}','newest',1,3)->'ids'),3,'page size limits the IDs');
select is(public.get_marketplace_total(filter),expected[position],
  dimension||' bucket '||position||' includes its lower bound and excludes its upper bound')
from facet_boundaries, lateral jsonb_array_elements(buckets) with ordinality as r(bucket,position)
cross join lateral (select jsonb_build_object('q','br17 facet fixture',dimension,bucket) as filter) f
order by dimension, position;

select ok(not exists (
  select 1 from facet_boundaries, lateral jsonb_array_elements(buckets) r(bucket)
  cross join lateral (select jsonb_build_object('q','br17 facet fixture',dimension,bucket) as filter) f
  where (public.get_marketplace_catalog(filter,'newest',1,2)->>'total')::bigint
    <> public.get_marketplace_total(filter)
),'catalog and live count match at every budget and year boundary');

select is((
  select public.get_marketplace_facets(
    jsonb_build_object('q','br17 facet fixture','style','coupé','budget','{"min":250000,"max":500000}'::jsonb),
    buckets, '[]', array['Coupé','Sedán']
  )->'style'
  from facet_boundaries where dimension='budget'
),'[{"key":"Coupé","label":"Coupé","count":1},{"key":"Sedán","label":"Sedán","count":1}]'::jsonb,
'style ignores itself and keeps the budget');

select is((
  select public.get_marketplace_facets(
    jsonb_build_object('q','br17 facet fixture','style','coupé','budget','{"min":250000,"max":500000}'::jsonb),
    buckets, '[]', array['Coupé','Sedán']
  )->'budget'->0->>'count'
  from facet_boundaries where dimension='budget'
),'1','budget ignores itself and respects style');

select ok(not has_function_privilege('anon','public.get_marketplace_catalog(jsonb,text,integer,integer)','EXECUTE')
  and not has_function_privilege('authenticated','public.marketplace_rows(jsonb)','EXECUTE'),
'raw queries are limited to server callers');

select is((
  select sum((entry->>'count')::bigint)
  from jsonb_array_elements(public.get_marketplace_facets(
    '{"q":"br17 facet fixture","era":{"min":1980,"max":1990}}', '[]', buckets, array['Coupé','Sedán']
  )->'era') entry
),9::numeric,'era ignores its own filter and does not add a missing-year bucket')
from facet_boundaries where dimension='era';

select is((
  select sum((entry->>'count')::bigint)
  from jsonb_array_elements(public.get_marketplace_facets(
    jsonb_build_object('q','br17 facet fixture','brand',brand_filter,'style','sedán'), '[]', '[]', array['Coupé','Sedán']
  )->'brand') entry
),4::numeric,'brand ignores its own filter and keeps style')
from (select lower(name) as brand_filter from public.brands order by id limit 1) parent;

create temporary table facet_revision_before as select public.get_marketplace_facet_revision()::bigint as revision;
update public.listings set price_mxn = price_mxn + 1 where owner_id = 'fe170000-0000-4000-8000-000000000001' and price_mxn is not null;
select is(public.get_marketplace_facet_revision()::bigint, revision + 1, 'price updates invalidate the shared facet cache')
from facet_revision_before;

select * from finish();
rollback;
