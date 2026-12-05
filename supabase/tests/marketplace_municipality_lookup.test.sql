begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

select ok(not has_schema_privilege('anon','marketplace_geo','USAGE'),'municipality registry remains private');
set local role anon;
select results_eq($$select * from public.get_marketplace_municipality('22014')$$,
  $$values ('22014'::text,'Querétaro'::text,'Querétaro'::text)$$,
  'anonymous lookup returns just ID, municipality and state');
select ok(exists(select 1 from public.get_marketplace_municipality('01001')),'leading zero in an INEGI key is preserved');
select is((select count(*) from public.get_marketplace_municipality('99999')),0::bigint,'unknown valid key returns no result');
select is((select count(*) from public.get_marketplace_municipality('22014..01001')),0::bigint,'malformed key returns no result');
reset role;

select * from finish();
rollback;
