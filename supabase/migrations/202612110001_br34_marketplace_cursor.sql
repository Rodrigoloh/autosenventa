begin;
set local lock_timeout='5s';

create function listing_summary_private.validate_catalog_filters(filters jsonb)
returns void language plpgsql immutable set search_path='' as $$
declare key text; value jsonb; amount numeric;
begin
  foreach key in array array['year_min','year_max','price_min','price_max'] loop
    value:=filters->key;
    if value is null or value='null'::jsonb then continue; end if;
    if jsonb_typeof(value)<>'number' then
      raise exception using errcode='22023',message=key||' must be an integer';
    end if;
    amount:=(value #>> '{}')::numeric;
    if amount<>trunc(amount) or (left(key,4)='year' and amount not between 1886 and 2100)
      or (left(key,5)='price' and amount not between 0 and 9999999999) then
      raise exception using errcode='22023',message=key||' is outside the supported integer range';
    end if;
  end loop;
  if (filters->>'year_min')::numeric>(filters->>'year_max')::numeric
    or (filters->>'price_min')::numeric>(filters->>'price_max')::numeric then
    raise exception using errcode='22023',message='Catalog filter minimum exceeds maximum';
  end if;
  if filters->'style' is not null and jsonb_typeof(filters->'style') not in ('null','string','array') then
    raise exception using errcode='22023',message='style must be text or an array of text';
  end if;
  if jsonb_typeof(filters->'style')='array' then
    if exists(select 1 from jsonb_array_elements(filters->'style') s(value)
      where jsonb_typeof(s.value)<>'string' or btrim(s.value #>> '{}')='') then
      raise exception using errcode='22023',message='style array must contain nonempty text';
    end if;
  end if;
end;
$$;
revoke all on function listing_summary_private.validate_catalog_filters(jsonb) from public,anon,authenticated;

-- No per-function SET so PostgreSQL can inline this private SQL row source.
create or replace function listing_summary_private.marketplace_rows(filters jsonb)
returns table(
  listing_id uuid, model_name text, brand_name text, style_name text,
  price numeric, model_year smallint, mileage integer, published_at timestamptz,
  matches_brand boolean, matches_style boolean, matches_budget boolean, matches_era boolean
)
language sql stable as $$
  select l.id, m.name, b.name, nullif(btrim(l.body_style), ''),
    l.price_mxn, l.year, l.mileage_km, l.published_at,
    coalesce(filters->>'brand','') = '' or coalesce(lower(b.name) = filters->>'brand', false),
    case when jsonb_typeof(filters->'style')='array' then
      jsonb_array_length(filters->'style')=0 or coalesce(lower(btrim(l.body_style)) in (
        select lower(btrim(value)) from jsonb_array_elements_text(filters->'style')
      ),false)
    else coalesce(filters->>'style','')='' or coalesce(lower(btrim(l.body_style))=lower(btrim(filters->>'style')),false) end,
    public.marketplace_in_range(l.price_mxn, filters->'budget')
    and ((filters->>'price_min') is null or l.price_mxn>=(filters->>'price_min')::numeric)
    and ((filters->>'price_max') is null or l.price_mxn<=(filters->>'price_max')::numeric),
    public.marketplace_in_range(l.year, filters->'era')
    and ((filters->>'year_min') is null or l.year>=(filters->>'year_min')::numeric)
    and ((filters->>'year_max') is null or l.year<=(filters->>'year_max')::numeric)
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
    and (coalesce(filters->>'transmission','')='' or
      listing_summary_private.transmission_bucket(l.transmission)=filters->>'transmission')
$$;

create or replace function public.marketplace_rows(filters jsonb)
returns table(
  listing_id uuid, model_name text, brand_name text, style_name text,
  price numeric, model_year smallint, mileage integer, published_at timestamptz,
  matches_brand boolean, matches_style boolean, matches_budget boolean, matches_era boolean
)
language sql stable set search_path='' as $$
  select base.listing_id,base.model_name,base.brand_name,base.style_name,
    base.price,base.model_year,base.mileage,listing_summary_private.last_publication(l.id,l.published_at),
    base.matches_brand,base.matches_style,base.matches_budget,base.matches_era
  from listing_summary_private.marketplace_rows(filters) base
  join public.listings l on l.id=base.listing_id
$$;

create or replace function public.get_marketplace_catalog(filters jsonb, sort_order text, requested_page integer, page_size integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform listing_summary_private.validate_catalog_filters(filters);
  return (with matching as materialized (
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
      case when sort_order = 'most_complete' then (listing_quality_private.completeness(listing_id)->>'score')::integer end desc nulls last,
      case when sort_order = 'price-asc' then price end asc nulls last,
      case when sort_order = 'price-desc' then price end desc nulls last,
      case when sort_order = 'mileage' then mileage end asc nulls last,
      published_at desc nulls last, case when sort_order='most_complete' then listing_id end asc, listing_id desc)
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
  from pagination cross join options);
end;
$$;

create or replace function public.get_marketplace_total(filters jsonb)
returns bigint language plpgsql stable security definer set search_path = '' as $$
begin
  perform listing_summary_private.validate_catalog_filters(filters);
  return (select count(*) from listing_summary_private.marketplace_rows(filters)
  where matches_brand and matches_style and matches_budget and matches_era);
end;
$$;

-- Keep the four-argument RPC separate for unambiguous PostgREST resolution.
create function public.get_marketplace_catalog(
  filters jsonb,sort_order text,requested_page integer,page_size integer,
  after_published_at timestamptz,after_id uuid
) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare batch_size integer:=least(greatest(page_size,1),50);
begin
  perform listing_summary_private.validate_catalog_filters(filters);
  if sort_order is distinct from 'newest' or coalesce(requested_page,1)<>1 then
    raise exception using errcode='22023',message='Catalog cursor requires newest and page 1';
  end if;
  if after_id is null and after_published_at is not null then
    raise exception using errcode='22023',message='Catalog cursor requires after_id';
  end if;
  return (
    with matching as not materialized (
      select r.listing_id,r.published_at
      from listing_summary_private.marketplace_rows(filters) r
      where r.matches_brand and r.matches_style and r.matches_budget and r.matches_era
    ), batch as materialized (
      select * from (
        (select * from matching m
         where m.published_at is not null and (
           after_id is null or (m.published_at,m.listing_id)<(after_published_at,after_id)
         )
         order by published_at desc nulls last,listing_id desc limit batch_size+1)
        union all
        (select * from matching m
         where m.published_at is null and (
           after_id is null or after_published_at is not null or m.listing_id<after_id
         )
         order by published_at desc nulls last,listing_id desc limit batch_size+1)
      ) candidates
      order by published_at desc nulls last,listing_id desc
      limit batch_size+1
    ), shown as materialized (
      select * from batch order by published_at desc nulls last,listing_id desc limit batch_size
    ), last_row as (
      select * from shown order by published_at asc nulls first,listing_id asc limit 1
    ), ids as (
      select coalesce(array_agg(listing_id order by published_at desc nulls last,listing_id desc),array[]::uuid[]) value from shown
    )
    select jsonb_build_object(
      'total',(select count(*) from matching),'page',1,'ids',to_jsonb(ids.value),
      'distanceKm',marketplace_geo.distances(filters->'location',ids.value),
      'nextCursor',case when (select count(*) from batch)>batch_size then
        (select jsonb_build_object('after_published_at',published_at,'after_id',listing_id) from last_row)
        else null end
    )
    from ids
  );
end;
$$;
revoke all on function public.get_marketplace_catalog(jsonb,text,integer,integer,timestamptz,uuid)
  from public,anon,authenticated;
grant execute on function public.get_marketplace_catalog(jsonb,text,integer,integer,timestamptz,uuid)
  to service_role;
commit;
