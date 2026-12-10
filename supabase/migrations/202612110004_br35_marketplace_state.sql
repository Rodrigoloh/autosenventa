begin;
set local lock_timeout = '5s';

-- Both catalogs, the total and facets use this set of matching municipality IDs.
create or replace function marketplace_geo.nearby(location jsonb)
returns table(id text) language sql stable set search_path = '' as $$
  select m.id
  from marketplace_geo.municipalities m
  where location = jsonb_build_object('stateId', location->>'stateId')
    and location->>'stateId' ~ '^(0[1-9]|[12][0-9]|3[0-2])$'
    and m.id between (location->>'stateId') || '000'
                 and (location->>'stateId') || '999'
  union all
  select m.id
  from marketplace_geo.municipalities m
  where not (location ? 'stateId')
    and extensions.st_dwithin(m.center, marketplace_geo.search_center(location),
      case when location->>'radiusKm' in ('10','25','50','100','250','500')
           then (location->>'radiusKm')::int * 1000 end)
$$;

commit;
