create function public.marketplace_search_key(label text)
returns text language sql immutable strict set search_path = '' as $$
  select lower(regexp_replace(normalize(label, NFD), U&'[\0300-\036f]', '', 'g'))
$$;

create function public.get_marketplace_suggestions(query text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with input as (
    select public.marketplace_search_key(left(btrim(query), 80)) as term
  ), visible_taxonomy as materialized (
    select distinct l.brand_id, l.model_id
    from input cross join public.marketplace_rows('{}'::jsonb) published
    join public.listings l on l.id = published.listing_id
    where char_length(input.term) >= 2
  ), candidates as (
    select 0 as priority, b.id, public.marketplace_search_key(b.name) as name_key,
      ''::text as brand_key,
      jsonb_build_object('kind', 'brand', 'id', b.id::text, 'label', b.name) as suggestion
    from public.brands b cross join input
    where exists (select 1 from visible_taxonomy v where v.brand_id = b.id)
      and starts_with(public.marketplace_search_key(b.name), input.term)
    union all
    select 1 as priority, m.id, public.marketplace_search_key(m.name), public.marketplace_search_key(b.name),
      jsonb_build_object('kind', 'model', 'id', m.id::text, 'label', m.name,
        'brand', jsonb_build_object('id', b.id::text, 'label', b.name))
    from public.models m join public.brands b on b.id = m.brand_id cross join input
    where exists (select 1 from visible_taxonomy v where v.model_id = m.id)
      and (
        starts_with(public.marketplace_search_key(m.name), input.term)
        or starts_with(public.marketplace_search_key(b.name || ' ' || m.name), input.term)
      )
  ), top_matches as (
    select * from candidates
    order by priority, name_key collate "C", brand_key collate "C", id
    limit 8
  )
  select coalesce(jsonb_agg(suggestion order by priority, name_key collate "C", brand_key collate "C", id), '[]'::jsonb)
  from top_matches
$$;

revoke all on function public.marketplace_search_key(text), public.get_marketplace_suggestions(text)
  from public, anon, authenticated;
grant execute on function public.get_marketplace_suggestions(text) to service_role;
