begin;
set local lock_timeout = '5s';
-- Admin-only seller application queue and the staff projection of BR-25 fields.
create or replace function public.list_seller_applications(target_status text default 'pending',target_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare results jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if public.current_role() is distinct from 'admin' then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  if target_status is null or target_status not in ('pending','approved','rejected') or target_offset is null or target_offset not between 0 and 10000 then
    return jsonb_build_object('ok',false,'code','INVALID');
  end if;
  select coalesce(jsonb_agg(to_jsonb(rows)),'[]'::jsonb) into results from (
    select a.id,p.username,a.brand,a.model,a.model_year as "year",a.city,a.description,a.status,
      a.photo_path as "photoPath",a.submitted_at as "submittedAt",a.reviewed_at as "reviewedAt",
      a.reviewed_by as "reviewedBy",a.decision_reason as reason
    from seller_access_private.applications a join public.profiles p on p.id=a.user_id
    where a.status=target_status order by a.submitted_at,a.id limit 21 offset target_offset
  ) rows;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('items',results - 20,'nextOffset',
    case when jsonb_array_length(results)>20 then target_offset+20 end));
end $$;

create or replace function public.review_seller_application(target_id uuid,target_decision text,target_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); request seller_access_private.applications; next_founder integer; maximum integer;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if public.current_role() is distinct from 'admin' then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  if target_decision is null or target_decision not in ('approved','rejected')
    or coalesce(length(trim(target_reason)),0) not between 1 and 1000
    or (target_decision='rejected' and coalesce(length(trim(target_reason)),0)<10) then
    return jsonb_build_object('ok',false,'code','INVALID');
  end if;
  select * into request from seller_access_private.applications where id=target_id for update;
  if request.id is null then return jsonb_build_object('ok',false,'code','NOT_FOUND'); end if;
  if request.user_id=actor then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  perform pg_advisory_xact_lock(hashtextextended('seller-access:'||request.user_id,0));
  if request.status<>'pending' then return jsonb_build_object('ok',false,'code','CONFLICT'); end if;
  if target_decision='approved' and not exists(select 1 from seller_access_private.access where user_id=request.user_id) then
    perform pg_advisory_xact_lock(hashtextextended('seller-founders',0));
    update seller_access_private.settings set founder_counter=founder_counter+1 where singleton returning founder_limit,founder_counter into maximum,next_founder;
    insert into seller_access_private.access(user_id,source,granted_by,founder_number)
    values(request.user_id,'staff',actor,case when next_founder<=maximum then next_founder end);
  end if;
  update seller_access_private.applications set status=target_decision,reviewed_at=now(),reviewed_by=actor,
    decision_reason=nullif(trim(target_reason),'') where id=request.id;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('id',request.id,'status',target_decision));
end $$;

create or replace function public.get_staff_dashboard()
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
      'listingTitle',(select l.title from public.listings l where l.id=latest.listing_id),'commentId',comment_id,'previousStatus',previous_status,'action',action
    ) order by created_at desc,kind,id desc) from latest),'[]'::jsonb)
  ) || staff_ops_private.seller_metrics() into result from counts;
  return jsonb_build_object('ok',true,'data',result);
end $$;

create or replace function public.list_users_with_roles(query text default '',target_offset integer default 0)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare query_key text := ltrim(lower(trim(coalesce(query,''))),'@'); result jsonb;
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
    'items',coalesce((select jsonb_agg(jsonb_build_object('id',id,'username',username,'displayName',display_name,'role',role,'createdAt',created_at,'listings',(select count(*) from public.listings l where l.owner_id=page.id and l.deletion_started_at is null))
      order by created_at desc,id desc) from page),'[]'::jsonb),
    'nextOffset',case when (select count(*) from matches)>50 then target_offset+50 end
  ) into result;
  return jsonb_build_object('ok',true,'data',result);
end $$;

create index profile_moderation_latest_idx on profile_private.moderation(user_id,field,id desc);

create function public.list_profile_moderation(target_state text default 'all',target_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare results jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if not public.is_staff() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  if target_state is null or target_state not in ('all','visible','hidden')
    or target_offset is null or target_offset not between 0 and 10000 then
    return jsonb_build_object('ok',false,'code','INVALID');
  end if;
  with candidates as (
    select d.user_id, f.field, f.excerpt, f.version from profile_private.details d
    cross join lateral (values ('avatar',null::text,d.avatar),('cover',null::text,d.cover),('bio',d.bio,null::uuid)) f(field,excerpt,version)
    where f.excerpt is not null or f.version is not null
    union
    select h.user_id,h.field,null::text,null::uuid from profile_private.hidden h
    where not exists(select 1 from profile_private.details d where d.user_id=h.user_id and
      case h.field when 'avatar' then d.avatar is not null when 'cover' then d.cover is not null else d.bio is not null end)
  ), page as (
    select p.username, p.display_name as "displayName", c.field, c.excerpt,
      (h.user_id is not null) as hidden, last.reason, last.created_at as "moderatedAt",
      case when c.version is not null then c.user_id||'/'||c.field||'/'||c.version||'/'||
        case c.field when 'avatar' then '192.webp' else '1200.webp' end end as "imagePath"
    from candidates c join public.profiles p on p.id=c.user_id
    left join profile_private.hidden h on (h.user_id,h.field)=(c.user_id,c.field)
    left join lateral (
      select m.reason,m.created_at from profile_private.moderation m
      where (m.user_id,m.field)=(c.user_id,c.field) order by m.id desc limit 1
    ) last on true
    where p.username is not null and (target_state='all' or (h.user_id is not null)=(target_state='hidden'))
    order by last.created_at desc nulls last,p.username,c.field
    offset target_offset limit 21
  )
  select coalesce(jsonb_agg(to_jsonb(page) order by "moderatedAt" desc nulls last,username,field),'[]'::jsonb) into results from page;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('items',results - 20,'nextOffset',
    case when jsonb_array_length(results)>20 then target_offset+20 end));
end $$;

create function public.get_seller_invite_stats()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if public.current_role() is distinct from 'admin' then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  select jsonb_build_object('issued',count(*),'redeemed',count(*) filter(where redeemed_at is not null),
    'expired',count(*) filter(where redeemed_at is null and expires_at<=now()))
    into result from seller_access_private.invites;
  return jsonb_build_object('ok',true,'data',result);
end $$;

revoke all on function public.list_profile_moderation(text,integer),public.get_seller_invite_stats() from public,anon,authenticated;
grant execute on function public.list_profile_moderation(text,integer),public.get_seller_invite_stats() to authenticated;
commit;
