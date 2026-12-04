begin;
create extension if not exists pgtap with schema extensions;
select plan(16);
select ok((select count(*)>=2400 and count(distinct left(id,2))=32 from marketplace_geo.municipalities),'INEGI coverage includes 32 states');
select ok(not has_schema_privilege('anon','marketplace_geo','USAGE'),'geometry schema is private');
select ok(exists(select 1 from public.search_marketplace_municipalities('queretaro') where id='22014'),'search folds accents');
select is(marketplace_geo.lookup('Querétaro','QUERETARO'),'22014','existing city and state map unambiguously');
select is(marketplace_geo.lookup('Ciudad de México','CDMX'),null::text,'city-wide text does not guess a borough');
select is(marketplace_geo.search_center('{"lat":91,"lng":0,"radiusKm":25}')::text,null::text,'invalid coordinates are rejected');
select is(marketplace_geo.search_center('{"municipalityId":"22014","radiusKm":1}')::text,null::text,'unsupported radius is rejected');

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values ('e7000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','geo-owner@example.test','x',now(),'{}','{"username":"geoowner"}',now(),now());
insert into public.listings(id,owner_id,title,variant,status,city,state_region,body_style)
values
 ('e7100000-0000-4000-8000-000000000001','e7000000-0000-4000-8000-000000000001','GeoTest Local','GeoTest Local','published','Querétaro','Querétaro','Convertible'),
 ('e7100000-0000-4000-8000-000000000002','e7000000-0000-4000-8000-000000000001','GeoTest Far','GeoTest Far','published','Tijuana','Baja California','Convertible'),
 ('e7100000-0000-4000-8000-000000000003','e7000000-0000-4000-8000-000000000001','GeoTest No Location','GeoTest No Location','published',null,null,'Convertible');

create temp table geography_filters as select '{"q":"geotest","location":{"municipalityId":"22014","radiusKm":25}}'::jsonb filters;
select is((select public.get_marketplace_total(filters) from geography_filters),1::bigint,'radius excludes distant and missing locations');
select is(public.get_marketplace_total('{"q":"geotest"}'),3::bigint,'Todo México includes missing locations');
select is((select (public.get_marketplace_catalog(filters,'newest',1,12)->>'total')::int from geography_filters),1,'catalog count matches total exactly');
select is((select public.get_marketplace_catalog(filters,'newest',1,12)->'distanceKm'->>'e7100000-0000-4000-8000-000000000001' from geography_filters),'0','result has rounded kilometers');
select is((select (public.get_marketplace_facets(filters,'[]','[]',array['Convertible'])->'style'->0->>'count')::int from geography_filters),1,'same geo predicate applies to facets');
select ok(not (select public.get_marketplace_catalog(filters,'newest',1,12) ?| array['lat','lng','center'] from geography_filters),'projections omit coordinates');
update public.listings set transmission = case when id='e7100000-0000-4000-8000-000000000001' then 'Manual' else 'CVT' end
where id in ('e7100000-0000-4000-8000-000000000001','e7100000-0000-4000-8000-000000000002');
select is((select public.get_marketplace_total(filters||'{"transmission":"manual"}') from geography_filters),1::bigint,'municipality radius and manual share the catalog predicate');
select is((select public.get_marketplace_total(filters||'{"transmission":"automatica"}') from geography_filters),0::bigint,'automatic outside the radius is excluded');
select is((select (public.get_marketplace_facets(filters||'{"transmission":"automatica"}','[]','[]',array['Convertible'])->'transmission'->0->>'count')::int from geography_filters),1,
  'transmission ignores its own filter and preserves the radius');
select * from finish();
rollback;
