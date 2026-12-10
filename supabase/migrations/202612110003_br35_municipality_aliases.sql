begin;
set local lock_timeout = '5s';

create table marketplace_geo.state_aliases (
  alias_key text primary key,
  state_key text not null
);

create table marketplace_geo.municipality_aliases (
  state_key text not null,
  alias_key text not null,
  municipality_id text not null references marketplace_geo.municipalities(id),
  primary key (state_key, alias_key)
);

alter table marketplace_geo.state_aliases enable row level security;
alter table marketplace_geo.municipality_aliases enable row level security;
revoke all on marketplace_geo.state_aliases, marketplace_geo.municipality_aliases
  from public, anon, authenticated, service_role;

insert into marketplace_geo.state_aliases (alias_key, state_key)
select marketplace_geo.normalized(alias), marketplace_geo.normalized_state(canonical_state)
from (values
  ('NL', 'Nuevo León'),
  ('N.L.', 'Nuevo León'),
  ('Nvo. León', 'Nuevo León'),
  ('EDO DE MEX', 'México'),
  ('Edomex', 'México'),
  ('Edo. Méx.', 'México'),
  ('CDMX', 'Ciudad de México'),
  ('DF', 'Ciudad de México'),
  ('Jal', 'Jalisco'),
  ('Qro', 'Querétaro')
) aliases(alias, canonical_state);

insert into marketplace_geo.municipality_aliases (state_key, alias_key, municipality_id)
values ('nuevo leon', 'mty', '19039'), ('jalisco', 'gdl', '14039');

create or replace function marketplace_geo.lookup(city text, state text)
returns text language sql stable set search_path = '' as $$
  with input as (
    select marketplace_geo.normalized($1) as city_key,
           coalesce(a.state_key, marketplace_geo.normalized_state($2)) as state_key
    from (values (marketplace_geo.normalized($2))) as raw(state_key)
    left join marketplace_geo.state_aliases a on a.alias_key = raw.state_key
  ), candidates as (
    select m.id
    from input i
    join marketplace_geo.municipalities m
      on m.normalized_state = i.state_key and m.normalized_name = i.city_key
    union
    select m.id
    from input i
    join marketplace_geo.municipality_aliases a
      on a.state_key = i.state_key and a.alias_key = i.city_key
    join marketplace_geo.municipalities m
      on m.id = a.municipality_id and m.normalized_state = i.state_key
  )
  select case when count(*) = 1 then min(id) end from candidates
$$;

commit;
