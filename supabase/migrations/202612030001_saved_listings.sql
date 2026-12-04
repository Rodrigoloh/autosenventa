create table public.saved_listings (
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);
create index saved_listings_page on public.saved_listings(user_id, saved_at desc, listing_id desc);
create index saved_listings_listing on public.saved_listings(listing_id);
alter table public.saved_listings enable row level security;
revoke all on public.saved_listings from public, anon, authenticated;
grant select on public.saved_listings to authenticated;
create policy saved_listings_read_own on public.saved_listings for select to authenticated
  using (user_id = (select auth.uid()));

create table public.saved_listing_limits (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  window_started_at timestamptz not null,
  changes integer not null
);
alter table public.saved_listing_limits enable row level security;
revoke all on public.saved_listing_limits from public, anon, authenticated;

create function public.set_saved_listing(target_listing_id uuid, desired_saved boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  already_saved boolean;
  moment timestamptz := clock_timestamp();
  changes_in_window integer;
begin
  if actor is null then return 'AUTH_REQUIRED'; end if;
  if target_listing_id is null or desired_saved is null then return 'NOT_FOUND'; end if;

  perform pg_advisory_xact_lock(hashtextextended('saved-listings:' || actor::text, 0));
  if desired_saved then
    perform 1 from public.listings l
    where l.id = target_listing_id and l.status = 'published' and l.deletion_started_at is null
    for share;
    if not found then return 'NOT_FOUND'; end if;
  end if;

  select exists (
    select 1 from public.saved_listings s where s.user_id = actor and s.listing_id = target_listing_id
  ) into already_saved;
  if already_saved = desired_saved then
    return case when desired_saved then 'SAVED' else 'UNSAVED' end;
  end if;

  insert into public.saved_listing_limits as limits (user_id, window_started_at, changes)
  values (actor, moment, 1)
  on conflict (user_id) do update set
    changes = case when limits.window_started_at <= moment - interval '1 minute' then 1 else limits.changes + 1 end,
    window_started_at = case when limits.window_started_at <= moment - interval '1 minute' then moment else limits.window_started_at end
  where limits.window_started_at <= moment - interval '1 minute' or limits.changes < 40
  returning changes into changes_in_window;
  if changes_in_window is null then return 'RATE_LIMITED'; end if;

  if desired_saved then
    insert into public.saved_listings (user_id, listing_id) values (actor, target_listing_id);
    return 'SAVED';
  end if;
  delete from public.saved_listings where user_id = actor and listing_id = target_listing_id;
  return 'UNSAVED';
end;
$$;

create function public.get_saved_listing_state(listing_ids uuid[])
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(requested.id::text, s.listing_id is not null), '{}'::jsonb)
  from (
    select distinct id from unnest(listing_ids[1:100]) as input(id) where id is not null
  ) requested
  left join public.saved_listings s on s.listing_id = requested.id and s.user_id = (select auth.uid())
$$;

create function public.list_saved_listings(page_size integer, before_saved_at timestamptz, before_listing_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with owned as (
    select s.listing_id, s.saved_at, l.status = 'published' and l.deletion_started_at is null as visible
    from public.saved_listings s join public.listings l on l.id = s.listing_id
    where s.user_id = (select auth.uid())
  ), page as (
    select listing_id, saved_at from owned
    where visible and (before_saved_at is null or (saved_at, listing_id) < (before_saved_at, before_listing_id))
    order by saved_at desc, listing_id desc limit (least(greatest(page_size, 1), 50) + 1)
  )
  select jsonb_build_object(
    'rows', coalesce((select jsonb_agg(page order by saved_at desc, listing_id desc) from page), '[]'::jsonb),
    'hiddenCount', (select count(*) from owned where not visible)
  )
$$;

revoke all on function public.set_saved_listing(uuid, boolean) from public, anon, authenticated;
revoke all on function public.get_saved_listing_state(uuid[]) from public, anon, authenticated;
revoke all on function public.list_saved_listings(integer, timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.set_saved_listing(uuid, boolean) to anon, authenticated;
grant execute on function public.get_saved_listing_state(uuid[]) to anon, authenticated;
grant execute on function public.list_saved_listings(integer, timestamptz, uuid) to authenticated;
