begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users(id,email,raw_user_meta_data)
values ('fe180000-0000-4000-8000-000000000001','suggestions-fixture@example.test','{"username":"suggestionstest"}');

insert into public.brands(name, slug) values
 ('QzÉco Norte','qzeco-north'), ('QzÉco Sur','qzeco-south'), ('QzÉco Oculta','qzeco-hidden');
insert into public.models(brand_id,name,slug)
select b.id, 'QzÉco ' || lpad(n::text,2,'0'), 'model-' || n
from public.brands b cross join generate_series(0,5) n
where b.slug in ('qzeco-north','qzeco-south','qzeco-hidden');

insert into public.listings(owner_id,title,brand_id,model_id,status,published_at)
select 'fe180000-0000-4000-8000-000000000001', 'Sugerencia de prueba', b.id, m.id,
  (case when b.slug='qzeco-hidden' then 'paused' else 'published' end)::public.listing_status, now()
from public.brands b join public.models m on m.brand_id=b.id
where b.slug in ('qzeco-north','qzeco-south','qzeco-hidden');

select is(public.get_marketplace_suggestions('q'),'[]'::jsonb,'one character returns no suggestions');
select is(public.get_marketplace_suggestions('  QZECO  '),public.get_marketplace_suggestions('qzéco'),'ignores accents, case and surrounding whitespace');
select is(jsonb_array_length(public.get_marketplace_suggestions('qzeco')),8,'combined limit is eight');
select is(public.get_marketplace_suggestions('qzeco')->0->>'kind','brand','brands come first');
select is(public.get_marketplace_suggestions('qzeco')->1->>'label','QzÉco Sur','second brand precedes models');
select is(public.get_marketplace_suggestions('qzeco')->2->>'kind','model','models follow brands');
select is((
  select array_agg(item->'brand'->>'label' order by ordinal)
  from jsonb_array_elements(public.get_marketplace_suggestions('qzeco 00')) with ordinality as s(item,ordinal)
),array['QzÉco Norte','QzÉco Sur'],'same model label keeps both brands and uses stable order');
select is(public.get_marketplace_suggestions('qzeco oculta'),'[]'::jsonb,'paused-only taxonomy stays out of suggestions');

select set_config('app.status_transition','allowed',true);
update public.listings set status='paused'
where owner_id='fe180000-0000-4000-8000-000000000001'
  and brand_id=(select id from public.brands where slug='qzeco-north');
select is(public.get_marketplace_suggestions('qzeco norte'),'[]'::jsonb,'hides a brand after its last published ad is withdrawn');
select ok(not has_function_privilege('anon','public.get_marketplace_suggestions(text)','EXECUTE')
  and has_function_privilege('service_role','public.get_marketplace_suggestions(text)','EXECUTE'),
'raw RPC is restricted to server callers');

select * from finish();
rollback;
