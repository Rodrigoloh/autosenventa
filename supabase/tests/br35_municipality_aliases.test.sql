begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

select is(marketplace_geo.lookup('Monterrey','Jalisco'), null::text, 'lookup uses the supplied state');
select is(marketplace_geo.lookup('Cuauhtémoc','CDMX'), '09015', 'CDMX selects its own Cuauhtémoc');
select is(marketplace_geo.lookup('Cuauhtémoc','DF'), '09015', 'DF resolves to Ciudad de México');
select is(marketplace_geo.lookup('Cuauhtémoc','Colima'), '06005', 'same name resolves separately in Colima');
select is(marketplace_geo.lookup('Cuauhtémoc',null), null::text, 'shared name without state stays unresolved');
select is(marketplace_geo.lookup('Ciudad de México','CDMX'), null::text, 'city-wide text must specify an alcaldía');
select is(marketplace_geo.lookup('MTY','NL'), '19039', 'city and state aliases combine');
select is(marketplace_geo.lookup('MTY','N.L.'), '19039', 'punctuated state alias resolves');
select is(marketplace_geo.lookup('Monterrey','Nvo. León'), '19039', 'abbreviated state name resolves');
select is(marketplace_geo.lookup('MTY','Jalisco'), null::text, 'city alias does not cross state lines');
select is(marketplace_geo.lookup('GDL','Jal'), '14039', 'Guadalajara aliases combine');
select is(marketplace_geo.lookup('Querétaro','Qro'), '22014', 'Querétaro state abbreviation resolves');
select is(marketplace_geo.lookup('Toluca','EDO DE MEX'), '15106', 'uppercase Estado de México abbreviation resolves');
select is(marketplace_geo.lookup('Toluca','Edomex'), '15106', 'Edomex state abbreviation resolves');
select is(marketplace_geo.lookup('Toluca','Edo. Méx.'), '15106', 'punctuated Estado de México abbreviation resolves');

insert into marketplace_geo.municipalities(id,name,state,center)
select ids.id,'Ambiguous BR35','Jalisco',m.center
from (values ('99998'),('99999')) ids(id) cross join marketplace_geo.municipalities m
where m.id='14039';
select is(marketplace_geo.lookup('Ambiguous BR35','Jal'), null::text, 'ambiguity within the selected state stays unresolved');

insert into auth.users(id,email,raw_user_meta_data)
values ('fe350000-0000-4000-8000-000000000090','aliases-br35@example.test','{"username":"aliasesbr35"}');

set local role authenticated;
select set_config('request.jwt.claim.sub','fe350000-0000-4000-8000-000000000090',true);
insert into public.listings(id,owner_id,city,state_region)
values ('fe351000-0000-4000-8000-000000000090','fe350000-0000-4000-8000-000000000090','MTY','NL');
select is((select municipality_id from public.listings where id='fe351000-0000-4000-8000-000000000090'),
  '19039', 'authenticated save resolves aliases through the trigger');
update public.listings set city='Ciudad de México',state_region='CDMX' where id='fe351000-0000-4000-8000-000000000090';
select is((select municipality_id from public.listings where id='fe351000-0000-4000-8000-000000000090'),
  null::text, 'city-wide text clears the obsolete municipality ID');
reset role;
select * from finish();
rollback;
