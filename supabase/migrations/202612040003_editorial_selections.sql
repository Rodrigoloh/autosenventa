create schema editorial_private;
revoke all on schema editorial_private from public, anon, authenticated;

create table editorial_private.operator (
  user_id uuid primary key references public.profiles on delete cascade
);
create table editorial_private.settings (
  singleton boolean primary key default true check(singleton),
  revision integer not null default 0,
  photo_minimum integer not null default 20 check(photo_minimum>=0),
  extra_photo integer not null default 5 check(extra_photo>=0),
  story integer not null default 20 check(story>=0),
  ownership integer not null default 5 check(ownership>=0),
  first_service integer not null default 15 check(first_service>=0),
  extra_service integer not null default 5 check(extra_service>=0),
  documentation integer not null default 10 check(documentation>=0),
  extra_documentation integer not null default 5 check(extra_documentation>=0),
  recency integer not null default 10 check(recency>=0)
);
insert into editorial_private.settings default values;

create table editorial_private.schedules (
  id uuid primary key default gen_random_uuid(),
  kind text not null check(kind in ('weekly','premium')),
  listing_ids uuid[] not null,
  period tstzrange not null,
  quote text check(length(quote)<=180),
  actor_id uuid not null,
  changed_at timestamptz not null default now(),
  cancelled_at timestamptz,
  check(not isempty(period) and not lower_inf(period) and not upper_inf(period)),
  check((kind='weekly' and cardinality(listing_ids)=1) or (kind='premium' and quote is null and cardinality(listing_ids)<=4))
);
create index active_editorial_schedules on editorial_private.schedules using gist(period) where cancelled_at is null;

create table editorial_private.audit (
  revision integer primary key,
  operation text not null,
  schedule_id uuid not null references editorial_private.schedules,
  actor_id uuid not null,
  created_at timestamptz not null default now()
);
create table editorial_private.auto_week (
  week date primary key,
  listing_id uuid references public.listings on delete set null
);
create table editorial_private.week_history (
  week date not null,
  listing_id uuid not null,
  first_selected_at timestamptz not null default now(),
  primary key(week,listing_id)
);

alter table editorial_private.operator enable row level security;
alter table editorial_private.settings enable row level security;
alter table editorial_private.schedules enable row level security;
alter table editorial_private.audit enable row level security;
alter table editorial_private.auto_week enable row level security;
alter table editorial_private.week_history enable row level security;

create view editorial_private.scores as
select l.id,l.published_at,
  p.photo_minimum + p.extra_photo*least(4,photos.total-4)/2 + p.story
  + case when own.owned_since_year is not null and own.known_owner_count<>'unknown' then p.ownership else 0 end
  + p.first_service + case when services.total>=2 then p.extra_service else 0 end
  + p.documentation + case when docs.insurance_current<>'unknown' and docs.owners_manual<>'unknown' then p.extra_documentation else 0 end
  + p.recency * case when l.published_at is null then 0 else least(1,greatest(0,1-extract(epoch from now()-l.published_at)/(90*86400.0))) end as score
from public.listings l
cross join editorial_private.settings p
join public.listing_documentation docs on docs.listing_id=l.id
left join public.listing_ownership_details own on own.listing_id=l.id
cross join lateral (
  select count(*) total, bool_or(m.is_cover and coalesce((m.variants->'gallery'->>'width')::integer,m.width)>=1600) wide
  from public.listing_media m where m.listing_id=l.id and m.deletion_started_at is null
) photos
cross join lateral (
  select count(distinct (r.service_date,trim(r.description))) total from public.listing_service_records r
  where r.listing_id=l.id and r.service_date is not null
) services
where l.status='published' and l.deletion_started_at is null
  and photos.total>=4 and photos.wide and services.total>=1
  and coalesce(nullif(trim(l.ownership_history),''),nullif(trim(own.ownership_notes),'')) is not null
  and docs.document_type is not null and docs.taxes_current<>'unknown'
  and docs.registration_card<>'unknown' and docs.emissions_status<>'unknown';

create function editorial_private.select_home(observed_at timestamptz)
returns jsonb language plpgsql set search_path='' as $$
declare
  current_week date := date_trunc('week',observed_at at time zone 'America/Mexico_City')::date;
  start_week timestamptz := current_week::timestamp at time zone 'America/Mexico_City';
  finish_week timestamptz := (current_week+7)::timestamp at time zone 'America/Mexico_City';
  effective uuid; auto_id uuid; weekly jsonb; premium jsonb; featured jsonb;
  weekly_pin editorial_private.schedules; premium_pin editorial_private.schedules; next_change timestamptz;
begin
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
    select w.listing_id into auto_id from editorial_private.auto_week w join editorial_private.scores s on s.id=w.listing_id where w.week=current_week;
    if auto_id is null then
      perform pg_advisory_xact_lock(hashtextextended('editorial-week:'||current_week,0));
      select w.listing_id into auto_id from editorial_private.auto_week w join editorial_private.scores s on s.id=w.listing_id where w.week=current_week;
      if auto_id is null then
        select s.id into auto_id from editorial_private.scores s where not exists(
          select 1 from editorial_private.week_history h where h.listing_id=s.id and h.week between current_week-56 and current_week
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

create function editorial_private.is_operator()
returns boolean language sql stable set search_path='' as $$
  select public.current_role()='admin' and exists(select 1 from editorial_private.operator where user_id=auth.uid())
$$;

create function public.get_home_editorial_selection()
returns jsonb language sql security definer set search_path='' as $$
  select editorial_private.select_home(now())
$$;

create function public.get_editorial_admin_state()
returns jsonb language plpgsql security definer set search_path='' as $$
declare schedules jsonb; history jsonb; rev integer;
begin
  if auth.uid() is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if editorial_private.is_operator() is not true then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  select revision into rev from editorial_private.settings;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'kind',kind,'listingIds',listing_ids,
    'startsAt',lower(period),'endsAt',upper(period),'quote',quote,'actorId',actor_id,'changedAt',changed_at,
    'cancelledAt',cancelled_at) order by changed_at desc),'[]'::jsonb)
  into schedules from (select * from editorial_private.schedules order by changed_at desc,id limit 100) tail;
  select coalesce(jsonb_agg(jsonb_build_object('revision',revision,'operation',operation,'scheduleId',schedule_id,
    'actorId',actor_id,'changedAt',created_at) order by revision desc),'[]'::jsonb)
  into history from (select * from editorial_private.audit order by revision desc limit 100) tail;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('revision',rev,'selection',editorial_private.select_home(now()),'schedules',schedules,'audit',history));
end $$;

create function public.update_editorial_selection(expected_revision integer,target_kind text,target_ids uuid[],
  starts_at timestamptz,ends_at timestamptz,target_quote text,cancel_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare rev integer; schedule_id uuid; actor uuid:=auth.uid(); period_value tstzrange; op text;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if editorial_private.is_operator() is not true then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  select revision into rev from editorial_private.settings for update;
  if expected_revision is distinct from rev then return jsonb_build_object('ok',false,'code','CONFLICT'); end if;
  if cancel_id is not null then
    update editorial_private.schedules set cancelled_at=now() where id=cancel_id and cancelled_at is null returning id into schedule_id;
    if schedule_id is null then return jsonb_build_object('ok',false,'code','NOT_FOUND'); end if;
    op:='cancel';
  else
    if target_kind is null or target_kind not in ('weekly','premium') or target_ids is null
       or (select count(distinct id) from unnest(target_ids) ids(id)) <> cardinality(target_ids)
       or (target_kind='weekly' and cardinality(target_ids)<>1)
       or (target_kind='premium' and (cardinality(target_ids)>4 or target_quote is not null))
       or coalesce(length(trim(target_quote)),0)>180
       or starts_at is null or ends_at is null or starts_at>=ends_at or ends_at<=now() then
      return jsonb_build_object('ok',false,'code','INVALID');
    end if;
    if exists(select 1 from unnest(target_ids) ids(id) where not exists(select 1 from editorial_private.scores s where s.id=ids.id)) then
      return jsonb_build_object('ok',false,'code','NOT_ELIGIBLE');
    end if;
    period_value:=tstzrange(starts_at,ends_at,'[)');
    if exists(select 1 from editorial_private.schedules where kind=target_kind and cancelled_at is null and period && period_value) then
      return jsonb_build_object('ok',false,'code','SCHEDULE_OVERLAP');
    end if;
    insert into editorial_private.schedules(kind,listing_ids,period,quote,actor_id) values(target_kind,target_ids,period_value,nullif(trim(target_quote),''),actor)
    returning id into schedule_id;
    op:='schedule';
  end if;
  update editorial_private.settings set revision=rev+1 where singleton;
  insert into editorial_private.audit(revision,operation,schedule_id,actor_id) values(rev+1,op,schedule_id,actor);
  return public.get_editorial_admin_state();
end $$;

revoke all on all functions in schema editorial_private from public, anon, authenticated;
revoke all on function public.get_home_editorial_selection(),public.get_editorial_admin_state(),
  public.update_editorial_selection(integer,text,uuid[],timestamptz,timestamptz,text,uuid) from public, anon, authenticated;
grant execute on function public.get_home_editorial_selection() to anon,authenticated;
grant execute on function public.get_editorial_admin_state(),
  public.update_editorial_selection(integer,text,uuid[],timestamptz,timestamptz,text,uuid) to authenticated;
