begin;
set local lock_timeout = '5s';
create schema staff_ops_private;
revoke all on schema staff_ops_private from public, anon, authenticated;
grant usage on schema staff_ops_private to authenticated;

create table staff_ops_private.role_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null,
  user_id uuid not null,
  previous_role public.app_role not null,
  next_role public.app_role not null,
  reason text not null check(char_length(reason) between 1 and 500),
  created_at timestamptz not null default now()
);
create table staff_ops_private.seller_settings_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null,
  previous_settings jsonb not null,
  next_settings jsonb not null,
  created_at timestamptz not null default now()
);
alter table staff_ops_private.role_audit enable row level security;
alter table staff_ops_private.seller_settings_audit enable row level security;

create function staff_ops_private.seller_metrics()
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'pendingSellerApplications', (select count(*) from seller_access_private.applications where status='pending'),
    'newPublishedThisWeek', count(*) filter (where l.status='published' and l.deletion_started_at is null),
    'weeklyQuota', jsonb_build_object('used',count(f.listing_id),'total',s.weekly_limit,'enabled',s.enabled,
      'startsAt', seller_access_private.week_start() at time zone 'America/Mexico_City',
      'endsAt', (seller_access_private.week_start() + interval '7 days') at time zone 'America/Mexico_City')
  )
  from seller_access_private.settings s
  left join seller_access_private.first_publications f
    on f.published_at>=seller_access_private.week_start() at time zone 'America/Mexico_City'
    and f.published_at<(seller_access_private.week_start() + interval '7 days') at time zone 'America/Mexico_City'
  left join public.listings l on l.id=f.listing_id
  where public.is_staff()
  group by s.weekly_limit,s.enabled
$$;
revoke all on function staff_ops_private.seller_metrics() from public,anon,authenticated;
grant execute on function staff_ops_private.seller_metrics() to authenticated;

create index listing_status_history_staff_dashboard_idx on public.listing_status_history(created_at desc,id desc)
  where to_status in ('in_review','changes_requested','rejected','approved','published','paused');
create index listing_comment_moderation_dashboard_idx on public.listing_comment_moderation_events(created_at desc,id desc);
create index staff_operations_profiles_registered_idx on public.profiles(created_at desc,id desc);

create function public.get_staff_dashboard()
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare actor uuid := auth.uid(); result jsonb;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if not public.is_staff() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  with counts as (
    select count(*) filter(where l.status='submitted' and l.reviewer_id is null) pending,
      count(*) filter(where l.status='in_review') in_review,
      count(*) filter(where l.status='in_review' and l.reviewer_id=actor) mine,
      count(*) filter(where l.status='changes_requested') changes_requested,
      count(*) filter(where l.status='paused') paused,
      count(*) filter(where l.status='published') published
    from public.listings l where l.deletion_started_at is null
  ), oldest as (
    select l.id,l.title,p.username,coalesce(l.submitted_at,l.created_at) submitted_at
    from public.listings l left join public.profiles p on p.id=l.owner_id
    where l.status='submitted' and l.reviewer_id is null and l.deletion_started_at is null
    order by coalesce(l.submitted_at,l.created_at),l.id limit 10
  ), status_events as (
    select h.id,h.created_at,p.username,h.listing_id,null::uuid comment_id,
      h.from_status::text previous_status,h.to_status::text action,'listingStatus' kind
    from public.listing_status_history h left join public.profiles p on p.id=h.actor_id
    where h.to_status in ('in_review','changes_requested','rejected','approved','published','paused')
    order by h.created_at desc,h.id desc limit 20
  ), comment_events as (
    select e.id,e.created_at,p.username,c.listing_id,e.comment_id,
      null::text previous_status,e.action,'commentModeration' kind
    from public.listing_comment_moderation_events e
    join public.listing_comments c on c.id=e.comment_id left join public.profiles p on p.id=e.actor_id
    order by e.created_at desc,e.id desc limit 20
  ), latest as (
    select * from (select * from status_events union all select * from comment_events) events
    order by created_at desc,kind,id desc limit 20
  )
  select jsonb_build_object(
    'queue',jsonb_build_object('pending',pending,'inReview',in_review,'mine',mine,'changesRequested',changes_requested,'paused',paused),
    'activePublished',published,
    'reportedComments',(select count(distinct comment_id) from public.listing_comment_reports where status='pending'),
    'newUsersLast7Days',(select count(*) from public.profiles where created_at>=now()-interval '7 days'),
    'oldestPending',coalesce((select jsonb_agg(jsonb_build_object('listingId',id,'title',title,'ownerUsername',username,'submittedAt',submitted_at)
      order by submitted_at,id) from oldest),'[]'::jsonb),
    'recentStaffActions',coalesce((select jsonb_agg(jsonb_build_object(
      'id',kind||':'||id,'kind',kind,'at',created_at,'actorUsername',username,'listingId',listing_id,
      'commentId',comment_id,'previousStatus',previous_status,'action',action
    ) order by created_at desc,kind,id desc) from latest),'[]'::jsonb)
  ) || staff_ops_private.seller_metrics() into result from counts;
  return jsonb_build_object('ok',true,'data',result);
end $$;

create function public.list_users_with_roles(query text default '',target_offset integer default 0)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare query_key text := lower(trim(coalesce(query,''))); result jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if public.current_role() is distinct from 'admin' then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  if char_length(query_key)>100 or target_offset is null or target_offset not between 0 and 100000 then
    return jsonb_build_object('ok',false,'code','INVALID');
  end if;
  with matches as materialized (
    select p.id,p.username,p.display_name,p.role,p.created_at from public.profiles p
    where query_key='' or p.id::text=query_key
      or strpos(lower(coalesce(p.username,'')),query_key)>0
      or strpos(lower(coalesce(p.display_name,'')),query_key)>0
    order by p.created_at desc,p.id desc offset target_offset limit 51
  ), page as (select * from matches order by created_at desc,id desc limit 50)
  select jsonb_build_object(
    'items',coalesce((select jsonb_agg(jsonb_build_object('id',id,'username',username,'displayName',display_name,'role',role,'createdAt',created_at)
      order by created_at desc,id desc) from page),'[]'::jsonb),
    'nextOffset',case when (select count(*) from matches)>50 then target_offset+50 end
  ) into result;
  return jsonb_build_object('ok',true,'data',result);
end $$;

create function staff_ops_private.keep_last_admin()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if old.role='admin' and new.role is distinct from 'admin' then
    perform pg_advisory_xact_lock(hashtextextended('staff-admin-role',0));
    if not exists(select 1 from public.profiles where role='admin' and id<>old.id) then
      raise exception 'LAST_ADMIN';
    end if;
  end if;
  return new;
end $$;
revoke all on function staff_ops_private.keep_last_admin() from public,anon,authenticated;
create trigger z_keep_last_admin before update of role on public.profiles
for each row execute function staff_ops_private.keep_last_admin();

create function public.set_user_role(target_user uuid,target_role public.app_role,target_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); old_role public.app_role; reason_value text := nullif(trim(target_reason),'');
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  perform pg_advisory_xact_lock(hashtextextended('staff-admin-role',0));
  if public.current_role() is distinct from 'admin' then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  if target_user is null or target_role is null or reason_value is null or char_length(reason_value)>500 then
    return jsonb_build_object('ok',false,'code','INVALID');
  end if;
  select p.role into old_role from public.profiles p where p.id=target_user for update;
  if not found then return jsonb_build_object('ok',false,'code','NOT_FOUND'); end if;
  if old_role='admin' and target_role<>'admin'
    and not exists(select 1 from public.profiles where role='admin' and id<>target_user) then
    return jsonb_build_object('ok',false,'code','LAST_ADMIN');
  end if;
  if old_role<>target_role then
    perform set_config('app.role_change','allowed',true);
    update public.profiles set role=target_role where id=target_user;
    perform set_config('app.role_change','',true);
    insert into staff_ops_private.role_audit(actor_id,user_id,previous_role,next_role,reason)
    values(actor,target_user,old_role,target_role,reason_value);
  end if;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('userId',target_user,'role',target_role));
end $$;

create or replace function public.set_user_role(target_user uuid,target_role public.app_role)
returns void language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
  result:=public.set_user_role(target_user,target_role,'Cambio desde la interfaz anterior');
  if result->>'ok'<>'true' then
    if result->>'code' in ('AUTH_REQUIRED','FORBIDDEN') then raise exception 'Admin role required'; end if;
    if result->>'code'='NOT_FOUND' then raise exception 'Profile not found'; end if;
    raise exception '%',result->>'code';
  end if;
end $$;

create function staff_ops_private.seller_settings_payload(s seller_access_private.settings)
returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('enabled',s.enabled,'weeklyLimit',s.weekly_limit,
    'activeListingLimit',s.active_limit,'invitesPerSeller',s.invite_limit)
$$;
revoke all on function staff_ops_private.seller_settings_payload(seller_access_private.settings) from public,anon,authenticated;

create function public.get_seller_program_settings()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare settings seller_access_private.settings;
begin
  if auth.uid() is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if public.current_role() is distinct from 'admin' then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  select * into strict settings from seller_access_private.settings;
  return jsonb_build_object('ok',true,'data',staff_ops_private.seller_settings_payload(settings));
end $$;

create function public.update_seller_program_settings(
  target_enabled boolean,target_weekly_limit integer,target_active_limit integer,target_invites integer
)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); previous jsonb; next jsonb;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  perform pg_advisory_xact_lock(hashtextextended('staff-admin-role',0));
  if public.current_role() is distinct from 'admin' then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  if target_enabled is null or target_weekly_limit is null or target_active_limit is null or target_invites is null
     or target_weekly_limit not between 1 and 100000 or target_active_limit not between 1 and 1000 or target_invites not between 0 and 50 then
    return jsonb_build_object('ok',false,'code','INVALID');
  end if;
  select staff_ops_private.seller_settings_payload(s) into strict previous from seller_access_private.settings s for update;
  next:=jsonb_build_object('enabled',target_enabled,'weeklyLimit',target_weekly_limit,'activeListingLimit',target_active_limit,'invitesPerSeller',target_invites);
  if next is distinct from previous then
    update seller_access_private.settings set enabled=target_enabled,weekly_limit=target_weekly_limit,
      active_limit=target_active_limit,invite_limit=target_invites where singleton;
    insert into staff_ops_private.seller_settings_audit(actor_id,previous_settings,next_settings) values(actor,previous,next);
  end if;
  return jsonb_build_object('ok',true,'data',next);
end $$;

revoke all on function public.get_staff_dashboard(),public.list_users_with_roles(text,integer),
  public.set_user_role(uuid,public.app_role,text),public.get_seller_program_settings(),
  public.update_seller_program_settings(boolean,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.get_staff_dashboard(),public.list_users_with_roles(text,integer),
  public.set_user_role(uuid,public.app_role,text),public.get_seller_program_settings(),
  public.update_seller_program_settings(boolean,integer,integer,integer) to authenticated;
commit;
