create extension if not exists postgis with schema extensions;
create extension if not exists unaccent with schema extensions;

create schema marketplace_geo;
revoke all on schema marketplace_geo from public, anon, authenticated;

create function marketplace_geo.normalized(value text)
returns text language sql immutable strict set search_path='' as $$
  select trim(regexp_replace(lower(extensions.unaccent(value)),'[^a-z0-9]+',' ','g'))
$$;

create function marketplace_geo.normalized_state(value text)
returns text language sql immutable strict set search_path='' as $$
  select case marketplace_geo.normalized(value)
    when 'estado de mexico' then 'mexico'
    when 'cdmx' then 'ciudad de mexico'
    when 'd f' then 'ciudad de mexico'
    when 'distrito federal' then 'ciudad de mexico'
    when 'michoacan de ocampo' then 'michoacan'
    when 'veracruz de ignacio de la llave' then 'veracruz'
    when 'coahuila de zaragoza' then 'coahuila'
    else marketplace_geo.normalized(value) end
$$;

create table marketplace_geo.municipalities (
  id text primary key check(id ~ '^[0-9]{5}$'),
  name text not null,
  state text not null,
  normalized_name text generated always as (marketplace_geo.normalized(name)) stored,
  normalized_state text generated always as (marketplace_geo.normalized_state(state)) stored,
  center extensions.geography(Point,4326) not null
);
alter table marketplace_geo.municipalities enable row level security;
create index municipalities_name on marketplace_geo.municipalities(normalized_state,normalized_name);
create index municipalities_center on marketplace_geo.municipalities using gist(center);

alter table public.listings add column municipality_id text references marketplace_geo.municipalities(id);
create index listings_public_municipality on public.listings(municipality_id)
where status='published' and deletion_started_at is null;

create function marketplace_geo.lookup(city text,state text)
returns text language sql stable set search_path='' as $$
  select case when count(*)=1 then min(id) end from marketplace_geo.municipalities m
  where normalized_name=marketplace_geo.normalized(city) and normalized_state=marketplace_geo.normalized_state(state)
$$;

create function marketplace_geo.normalize_listing()
returns trigger language plpgsql security definer set search_path='' as $$
declare municipality marketplace_geo.municipalities;
begin
  if new.municipality_id is not null and (tg_op='INSERT' or new.municipality_id is distinct from old.municipality_id) then
    select * into municipality from marketplace_geo.municipalities where id=new.municipality_id;
    if municipality.id is not null then
      new.city:=municipality.name;
      new.state_region:=municipality.state;
    end if;
  elsif tg_op='INSERT' or new.city is distinct from old.city or new.state_region is distinct from old.state_region then
    new.municipality_id:=marketplace_geo.lookup(new.city,new.state_region);
  end if;
  return new;
end $$;

create trigger marketplace_location_normalized before insert or update of city,state_region,municipality_id on public.listings
for each row execute function marketplace_geo.normalize_listing();

create function marketplace_geo.search_center(location jsonb)
returns extensions.geography language plpgsql stable set search_path='' as $$
declare spot extensions.geography; latitude double precision; longitude double precision;
begin
  if jsonb_typeof(location) is distinct from 'object' or coalesce(location->>'radiusKm','') not in ('10','25','50','100','250','500') then return null; end if;
  if location ? 'municipalityId' and not (location ?| array['lat','lng']) then
    select center into spot from marketplace_geo.municipalities where id=location->>'municipalityId';
    return spot;
  end if;
  if not (location ? 'municipalityId') and jsonb_typeof(location->'lat')='number' and jsonb_typeof(location->'lng')='number'
     and (location->>'lat')::numeric between -90 and 90 and (location->>'lng')::numeric between -180 and 180 then
    latitude := (location->>'lat')::double precision;
    longitude := (location->>'lng')::double precision;
    return extensions.st_setsrid(extensions.st_makepoint(longitude,latitude),4326)::extensions.geography;
  end if;
  return null;
end $$;

create function marketplace_geo.nearby(location jsonb)
returns table(id text) language sql stable set search_path='' as $$
  select m.id from marketplace_geo.municipalities m
  where extensions.st_dwithin(m.center,marketplace_geo.search_center(location),
    case when location->>'radiusKm' in ('10','25','50','100','250','500') then (location->>'radiusKm')::int*1000 end)
$$;

create function marketplace_geo.distances(location jsonb,listing_ids uuid[])
returns jsonb language sql stable set search_path='' as $$
  select coalesce(jsonb_object_agg(l.id,round(extensions.st_distance(m.center,marketplace_geo.search_center(location))/1000.0)::integer),'{}'::jsonb)
  from public.listings l join marketplace_geo.municipalities m on m.id=l.municipality_id
  where l.id=any(listing_ids) and marketplace_geo.search_center(location) is not null
$$;

create function public.search_marketplace_municipalities(query text)
returns table(id text,name text,state text)
language sql stable security definer set search_path='' as $$
  with needle as (select marketplace_geo.normalized(left(query,100)) value)
  select m.id,m.name,m.state from marketplace_geo.municipalities m cross join needle
  where length(needle.value)>=2 and (strpos(m.normalized_name,needle.value)>0
    or strpos(m.normalized_name||' '||m.normalized_state,needle.value)>0)
  order by (m.normalized_name=needle.value) desc,(m.normalized_name like needle.value||'%') desc,m.normalized_name,m.state,m.id
  limit 12
$$;

revoke all on all functions in schema marketplace_geo from public,anon,authenticated;
revoke all on function public.search_marketplace_municipalities(text) from public;
grant execute on function public.search_marketplace_municipalities(text) to anon,authenticated;

create trigger marketplace_location_facets_changed after update of municipality_id on public.listings
for each statement execute function public.bump_marketplace_facet_revision();
create trigger marketplace_municipality_facets_changed after insert or update or delete on marketplace_geo.municipalities
for each statement execute function public.bump_marketplace_facet_revision();

create or replace function public.marketplace_rows(filters jsonb)
returns table(
  listing_id uuid, model_name text, brand_name text, style_name text,
  price numeric, model_year smallint, mileage integer, published_at timestamptz,
  matches_brand boolean, matches_style boolean, matches_budget boolean, matches_era boolean
)
language sql stable set search_path = '' as $$
  select l.id, m.name, b.name, nullif(btrim(l.body_style), ''),
    l.price_mxn, l.year, l.mileage_km, l.published_at,
    coalesce(filters->>'brand','') = '' or coalesce(lower(b.name) = filters->>'brand', false),
    coalesce(filters->>'style','') = '' or coalesce(lower(btrim(l.body_style)) = filters->>'style', false),
    public.marketplace_in_range(l.price_mxn, filters->'budget'),
    public.marketplace_in_range(l.year, filters->'era')
  from public.listings l
  left join public.brands b on b.id = l.brand_id
  left join public.models m on m.id = l.model_id
  where l.status = 'published' and l.deletion_started_at is null
    and (coalesce(filters->>'q','') = '' or strpos(
      lower(concat_ws(' ', l.title, l.year, b.name, m.name, nullif(l.variant,''), nullif(l.city,''), nullif(l.state_region,''))),
      filters->>'q'
    ) > 0)
    and (not coalesce(filters ? 'location',false) or l.municipality_id in (select id from marketplace_geo.nearby(filters->'location')))
    and (coalesce(filters->>'model','') = '' or lower(m.name) = filters->>'model')
$$;

create or replace function public.get_marketplace_catalog(filters jsonb, sort_order text, requested_page integer, page_size integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  with matching as materialized (
    select * from public.marketplace_rows(filters)
    where matches_brand and matches_style and matches_budget and matches_era
  ), sizing as (
    select count(*) as total, least(greatest(page_size,1),50) as size from matching
  ), pagination as (
    select total, size, least(greatest(requested_page,1), greatest((total + size - 1) / size, 1)) as page from sizing
  ), page_ids as (
    select listing_id, row_number() over catalog_order as position
    from matching
    window catalog_order as (order by
      case when sort_order = 'price-asc' then price end asc nulls last,
      case when sort_order = 'price-desc' then price end desc nulls last,
      case when sort_order = 'mileage' then mileage end asc nulls last,
      published_at desc nulls last, listing_id desc)
    order by position
    limit (select size from pagination) offset (select (page - 1) * size from pagination)
  ), options as (
    select array_agg(distinct brand_name order by brand_name) filter (where brand_name is not null) as brands,
      array_agg(distinct model_name order by model_name) filter (
        where model_name is not null and (coalesce(filters->>'brand','') = '' or lower(brand_name) = filters->>'brand')
      ) as models
    from public.marketplace_rows('{}'::jsonb)
  )
  select jsonb_build_object(
    'total', total, 'page', page,
    'ids', coalesce((select jsonb_agg(listing_id order by position) from page_ids), '[]'::jsonb),
    'distanceKm', marketplace_geo.distances(filters->'location',array(select listing_id from page_ids)),
    'brands', coalesce(to_jsonb(brands), '[]'::jsonb), 'models', coalesce(to_jsonb(models), '[]'::jsonb)
  )
  from pagination cross join options
$$;
