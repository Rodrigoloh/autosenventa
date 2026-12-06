begin;
set local lock_timeout = '5s';
create or replace view editorial_private.scores as
select l.id,l.published_at,(q.value->>'score')::numeric as score from public.listings l
cross join listing_quality_private.settings cfg
cross join lateral (select listing_quality_private.completeness(l.id) value) q
where l.status='published' and l.deletion_started_at is null and (q.value->>'score')::integer>=cfg.editorial_min_score
and (select count(*) from public.listing_media m where m.listing_id=l.id and m.deletion_started_at is null and exists(select 1 from storage.objects o where o.bucket_id='listing-media' and o.name=m.storage_path))>=6
and exists(select 1 from public.listing_media m where m.listing_id=l.id and m.deletion_started_at is null and m.is_cover and coalesce((m.variants->'gallery'->>'width')::integer,m.width)>=1600 and exists(select 1 from storage.objects o where o.bucket_id='listing-media' and o.name=m.storage_path));
create or replace function editorial_private.select_home(observed_at timestamptz)
returns jsonb language plpgsql set search_path='' as $$
declare
  current_week date := date_trunc('week',observed_at at time zone 'America/Mexico_City')::date;
  start_week timestamptz := current_week::timestamp at time zone 'America/Mexico_City';
  finish_week timestamptz := (current_week+7)::timestamp at time zone 'America/Mexico_City';
  effective uuid; auto_id uuid; weekly jsonb; premium jsonb; featured jsonb;
  weekly_pin editorial_private.schedules; premium_pin editorial_private.schedules; next_change timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended('br28-editorial',0));
  select * into weekly_pin from editorial_private.schedules
    where kind='weekly' and cancelled_at is null and period @> observed_at;
  select * into premium_pin from editorial_private.schedules
    where kind='premium' and cancelled_at is null and period @> observed_at;
  if weekly_pin.id is not null and exists(select 1 from editorial_private.scores where id=weekly_pin.listing_ids[1])
    and not exists(select 1 from editorial_private.week_history h where h.listing_id=weekly_pin.listing_ids[1]
      and h.week>=current_week-56 and h.week<current_week) then
    effective := weekly_pin.listing_ids[1];
    weekly := jsonb_build_object('listingId',effective,'source','manual','quote',weekly_pin.quote,
      'startsAt',greatest(start_week,lower(weekly_pin.period)),'endsAt',least(finish_week,upper(weekly_pin.period)));
  else
    auto_id:=null;
    if auto_id is null then
      perform pg_advisory_xact_lock(hashtextextended('editorial-week:'||current_week,0));
      auto_id:=null;
      if auto_id is null then
        select s.id into auto_id from editorial_private.scores s where not exists(
          select 1 from editorial_private.week_history h where h.listing_id=s.id and h.week>=current_week-56 and h.week<current_week
        ) order by s.score desc,s.published_at desc nulls last,s.id limit 1;
        if auto_id is not null then
          insert into editorial_private.auto_week(week,listing_id) values(current_week,auto_id)
          on conflict(week) do update set listing_id=excluded.listing_id;
        end if;
      end if;
    end if;
    effective := auto_id;
    if effective is not null then
      weekly := jsonb_build_object('listingId',effective,'source','automatic','quote',null,
        'startsAt',start_week,'endsAt',finish_week);
    end if;
  end if;
  if effective is not null then
    insert into editorial_private.week_history(week,listing_id,first_selected_at) values(current_week,effective,observed_at)
    on conflict do nothing;
  end if;

  with ranked as materialized (
    select id,published_at,score,array_position(premium_pin.listing_ids,id) pin_position
    from editorial_private.scores where id is distinct from effective
  ), top_four as materialized (
    select * from ranked order by pin_position nulls last,score desc,published_at desc nulls last,id limit 4
  ), top_six as (
    select * from ranked r where not exists(select 1 from top_four t where t.id=r.id)
    order by score desc,published_at desc nulls last,id limit 6
  )
  select (select coalesce(jsonb_agg(jsonb_build_object('listingId',id,'source',case when pin_position is null then 'automatic' else 'manual' end)
          order by pin_position nulls last,score desc,published_at desc nulls last,id),'[]'::jsonb) from top_four),
      (select coalesce(jsonb_agg(jsonb_build_object('listingId',id,'source','automatic') order by score desc,published_at desc nulls last,id),'[]'::jsonb) from top_six)
  into premium,featured;

  select least(finish_week,min(change.at)) into next_change from editorial_private.schedules s
  cross join lateral (values(lower(s.period)),(upper(s.period))) change(at)
  where s.cancelled_at is null and change.at>observed_at;
  return jsonb_build_object('weekly',weekly,'premium',premium,'featured',featured,'nextRefreshAt',next_change);
end $$;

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
  from pagination cross join options
$$;
commit;
