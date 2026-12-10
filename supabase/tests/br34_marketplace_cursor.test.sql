begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,email,raw_user_meta_data)
values ('fe340000-0000-4000-8000-000000000001','catalog-br34@example.test','{"username":"catalogbr34"}');
insert into public.listings(id,owner_id,title,variant,status,year,price_mxn,body_style,published_at)
select ('fe341000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
 'fe340000-0000-4000-8000-000000000001','BR34 cursor fixture','BR34 cursor fixture','published',yr,price,style,at
from (values
 (1,1989,249999,'Coupé','2026-01-01'::timestamptz),
 (2,1990,250000,'Sedán','2026-01-02'::timestamptz),
 (3,1991,300000,'Coupé','2026-01-02'::timestamptz),
 (4,1992,400000,'SUV','2026-01-03'::timestamptz),
 (5,1993,500000,'Coupé',null),
 (6,1994,550000,'SUV',null)
) v(n,yr,price,style,at);

create temp table cursor_pages(n int primary key, response jsonb);
insert into cursor_pages values(1,public.get_marketplace_catalog('{"q":"br34 cursor fixture"}','newest',1,2,null,null));
select is((select response->'ids' from cursor_pages where n=1),
 '["fe341000-0000-4000-8000-000000000004","fe341000-0000-4000-8000-000000000003"]'::jsonb,'first page uses timestamp and descending UUID tie break');

insert into public.listings(id,owner_id,title,variant,status,year,price_mxn,body_style,published_at)
values('fe341000-0000-4000-8000-000000000007','fe340000-0000-4000-8000-000000000001','BR34 cursor fixture','BR34 cursor fixture','published',1995,350000,'Sedán','2026-01-04');

insert into cursor_pages
select n+1,public.get_marketplace_catalog('{"q":"br34 cursor fixture"}','newest',1,2,
 (response->'nextCursor'->>'after_published_at')::timestamptz,(response->'nextCursor'->>'after_id')::uuid)
from cursor_pages where n=1;
insert into cursor_pages
select n+1,public.get_marketplace_catalog('{"q":"br34 cursor fixture"}','newest',1,1,
 (response->'nextCursor'->>'after_published_at')::timestamptz,(response->'nextCursor'->>'after_id')::uuid)
from cursor_pages where n=2;
insert into cursor_pages
select n+1,public.get_marketplace_catalog('{"q":"br34 cursor fixture"}','newest',1,2,
 (response->'nextCursor'->>'after_published_at')::timestamptz,(response->'nextCursor'->>'after_id')::uuid)
from cursor_pages where n=3;
select is((select array_agg(id order by n,ord) from cursor_pages cross join lateral jsonb_array_elements_text(response->'ids') with ordinality a(id,ord)),
 array['fe341000-0000-4000-8000-000000000004','fe341000-0000-4000-8000-000000000003',
 'fe341000-0000-4000-8000-000000000002','fe341000-0000-4000-8000-000000000001',
 'fe341000-0000-4000-8000-000000000006','fe341000-0000-4000-8000-000000000005'],
 'no skipped or repeated older rows after a newer publication, including null timestamps');
select is((select response->>'total' from cursor_pages where n=2),'7','total counts all matching rows, not only those after cursor');
select is((select response->'nextCursor' from cursor_pages where n=4),'null'::jsonb,'last page has no cursor');
select is(public.get_marketplace_catalog('{"q":"br34 cursor fixture"}','newest',1,2,null,null)->'ids'->>0,
 'fe341000-0000-4000-8000-000000000007','fresh feed includes the newly published row');

select is(public.get_marketplace_total('{"q":"br34 cursor fixture","year_min":1990,"year_max":1991,"price_min":250000,"price_max":300000}'),2::bigint,'inclusive independent ranges');
select is(public.get_marketplace_total('{"q":"br34 cursor fixture","year_min":1990,"year_max":1990,"price_min":250000,"price_max":250000}'),1::bigint,'equal bounds select exact values');
select is(public.get_marketplace_total('{"q":"br34 cursor fixture","era":{"min":1990,"max":2000},"budget":{"min":250000,"max":500000},"price_min":300000,"price_max":500000}'),3::bigint,'free ranges intersect legacy half-open buckets');
select is(public.get_marketplace_total('{"q":"br34 cursor fixture","style":[" COUPÉ ","sedán"],"year_max":1992}'),3::bigint,'styles match OR and respect the other filters');
select is(public.get_marketplace_catalog('{"q":"br34 cursor fixture","style":["coupé","sedán"],"year_max":1992}','newest',1,1,null,null)->>'total','3','cursor and count share filters');
select is(public.get_marketplace_total('{"q":"br34 cursor fixture","style":"Coupé"}'),3::bigint,'one style remains supported');
select is(public.get_marketplace_total('{"q":"br34 cursor fixture","style":[]}'),7::bigint,'empty style list is unfiltered');
select is(public.get_marketplace_catalog('{"q":"br34 cursor fixture","style":["coupé","sedán"],"year_max":1992}','price-asc',2,1)->'ids'->>0,
 'fe341000-0000-4000-8000-000000000002','legacy numbered page and price order still work');
select throws_ok($$select public.get_marketplace_total('{"price_min":12.5}')$$,'22023',null,'fractional pesos rejected');
select throws_ok($$select public.get_marketplace_total('{"price_min":-1}')$$,'22023',null,'negative price rejected');
select throws_ok($$select public.get_marketplace_total('{"year_min":"1990"}')$$,'22023',null,'numeric strings rejected');
select throws_ok($$select public.get_marketplace_total('{"year_max":2101}')$$,'22023',null,'outside supported year rejected');
select throws_ok($$select public.get_marketplace_catalog('{"year_min":2000,"year_max":1990}','newest',1,2)$$,'22023',null,'inverted range rejected');
select throws_ok($$select public.get_marketplace_total('{"style":["SUV",12]}')$$,'22023',null,'non-text style rejected');
select throws_ok($$select public.get_marketplace_catalog('{}','price-asc',1,2,null,null)$$,'22023',null,'cursor does not silently reorder price requests');
select throws_ok($$select public.get_marketplace_catalog('{}','newest',1,2,now(),null)$$,'22023',null,'timestamp without UUID rejected');
select ok(not has_function_privilege('anon','public.get_marketplace_catalog(jsonb,text,integer,integer,timestamptz,uuid)','EXECUTE')
 and not has_function_privilege('authenticated','public.get_marketplace_catalog(jsonb,text,integer,integer,timestamptz,uuid)','EXECUTE')
 and has_function_privilege('service_role','public.get_marketplace_catalog(jsonb,text,integer,integer,timestamptz,uuid)','EXECUTE'),
 'cursor RPC preserves service-only access');
select * from finish();
rollback;
