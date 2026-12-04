create index listings_public_marketplace_order
  on public.listings(published_at desc nulls last, id desc)
  where status = 'published' and deletion_started_at is null;

create function public.marketplace_in_range(value numeric, bounds jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select bounds is null or (
    value is not null
    and ((bounds->>'min') is null or value >= (bounds->>'min')::numeric)
    and ((bounds->>'max') is null or value < (bounds->>'max')::numeric)
  )
$$;

create function public.marketplace_rows(filters jsonb)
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
    and (coalesce(filters->>'model','') = '' or lower(m.name) = filters->>'model')
$$;

create function public.get_marketplace_catalog(filters jsonb, sort_order text, requested_page integer, page_size integer)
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
    'brands', coalesce(to_jsonb(brands), '[]'::jsonb), 'models', coalesce(to_jsonb(models), '[]'::jsonb)
  )
  from pagination cross join options
$$;

create function public.get_marketplace_total(filters jsonb)
returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from public.marketplace_rows(filters)
  where matches_brand and matches_style and matches_budget and matches_era
$$;

create function public.get_marketplace_facets(filters jsonb, budgets jsonb, eras jsonb, styles text[])
returns jsonb language sql stable security definer set search_path = '' as $$
  with matches as materialized (select * from public.marketplace_rows(filters)),
  style_counts as (
    select labels.label as key, labels.label, count(m.listing_id) as count, labels.position
    from unnest(styles) with ordinality as labels(label, position)
    left join matches m on lower(m.style_name) = lower(labels.label)
      and m.matches_brand and m.matches_budget and m.matches_era
    group by labels.label, labels.position
  ), budget_counts as (
    select r.bucket->>'key' as key, r.bucket->>'label' as label, count(m.listing_id) as count, r.position
    from jsonb_array_elements(budgets) with ordinality as r(bucket, position)
    left join matches m on m.matches_brand and m.matches_style and m.matches_era
      and public.marketplace_in_range(m.price, r.bucket)
    group by r.bucket, r.position
  ), era_counts as (
    select r.bucket->>'key' as key, r.bucket->>'label' as label, count(m.listing_id) as count, r.position
    from jsonb_array_elements(eras) with ordinality as r(bucket, position)
    left join matches m on m.matches_brand and m.matches_style and m.matches_budget
      and public.marketplace_in_range(m.model_year, r.bucket)
    group by r.bucket, r.position
  ), brand_counts as (
    select brand_name as key, brand_name as label,
      count(*) filter (where matches_style and matches_budget and matches_era) as count
    from matches where brand_name is not null group by brand_name
  )
  select jsonb_build_object(
    'style', coalesce((select jsonb_agg(to_jsonb(s) - 'position' order by position) from style_counts s), '[]'::jsonb),
    'budget', coalesce((select jsonb_agg(to_jsonb(b) - 'position' order by position) from budget_counts b), '[]'::jsonb),
    'era', coalesce((select jsonb_agg(to_jsonb(e) - 'position' order by position) from era_counts e), '[]'::jsonb),
    'brand', coalesce((select jsonb_agg(to_jsonb(b) order by label) from brand_counts b), '[]'::jsonb)
  )
$$;

revoke all on function public.marketplace_in_range(numeric,jsonb), public.marketplace_rows(jsonb),
  public.get_marketplace_catalog(jsonb,text,integer,integer), public.get_marketplace_total(jsonb),
  public.get_marketplace_facets(jsonb,jsonb,jsonb,text[]) from public, anon, authenticated;
grant execute on function public.get_marketplace_catalog(jsonb,text,integer,integer),
  public.get_marketplace_total(jsonb), public.get_marketplace_facets(jsonb,jsonb,jsonb,text[]) to service_role;

create table public.marketplace_facet_revision (
  singleton boolean primary key check (singleton),
  revision bigint not null default 0
);
insert into public.marketplace_facet_revision(singleton) values (true);
alter table public.marketplace_facet_revision enable row level security;
revoke all on public.marketplace_facet_revision from public, anon, authenticated;

create function public.bump_marketplace_facet_revision()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.marketplace_facet_revision set revision = revision + 1 where singleton;
  return null;
end;
$$;
revoke all on function public.bump_marketplace_facet_revision() from public, anon, authenticated;

create trigger marketplace_listing_facets_changed
after insert or delete or update of title, year, price_mxn, body_style, brand_id, model_id,
  city, state_region, variant, status, deletion_started_at on public.listings
for each statement execute function public.bump_marketplace_facet_revision();

create trigger marketplace_brand_facets_changed
after insert or delete or update of name on public.brands
for each statement execute function public.bump_marketplace_facet_revision();

create trigger marketplace_model_facets_changed
after insert or delete or update of name on public.models
for each statement execute function public.bump_marketplace_facet_revision();

create function public.get_marketplace_facet_revision()
returns text language sql stable security definer set search_path = '' as $$
  select revision::text from public.marketplace_facet_revision
$$;
revoke all on function public.get_marketplace_facet_revision() from public, anon, authenticated;
grant execute on function public.get_marketplace_facet_revision() to service_role;
