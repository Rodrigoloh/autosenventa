begin;

-- Editorial is readable by all admins. Writes remain limited to designated
-- operators and the identity-pinned superadmin.
create or replace function editorial_private.is_operator()
returns boolean language sql stable security definer set search_path='' as $$
  select public.is_superadmin() or (
    public.is_admin() and exists(select 1 from editorial_private.operator where user_id=auth.uid())
  )
$$;

create or replace function public.get_editorial_admin_state()
returns jsonb language plpgsql security definer set search_path='' as $$
declare schedules jsonb; history jsonb; rev integer;
begin
  if auth.uid() is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if not public.is_admin() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  select revision into rev from editorial_private.settings;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'kind',kind,'listingIds',listing_ids,
    'startsAt',lower(period),'endsAt',upper(period),'quote',quote,'actorId',actor_id,'changedAt',changed_at,
    'cancelledAt',cancelled_at) order by changed_at desc),'[]'::jsonb)
  into schedules from (select * from editorial_private.schedules order by changed_at desc,id limit 100) tail;
  select coalesce(jsonb_agg(jsonb_build_object('revision',revision,'operation',operation,'scheduleId',schedule_id,
    'actorId',actor_id,'changedAt',created_at) order by revision desc),'[]'::jsonb)
  into history from (select * from editorial_private.audit order by revision desc limit 100) tail;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('revision',rev,'canEdit',editorial_private.is_operator(),'selection',editorial_private.select_home(now()),'schedules',schedules,'audit',history));
end $$;

create or replace function public.get_listing_quality_settings() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
 return (select to_jsonb(s)-'singleton' from listing_quality_private.settings s);
end $$;

create or replace function public.transition_listing(target_id uuid, target_status public.listing_status) returns void
language plpgsql security definer set search_path = '' as $$
declare current_listing public.listings; allowed boolean := false;
begin
  if auth.uid() is null then raise exception 'Not authorized'; end if;
  select * into current_listing from public.listings where id = target_id for update;
  if current_listing.id is null then raise exception 'Listing not found'; end if;
  if current_listing.owner_id=auth.uid() and target_status in ('in_review','approved','published') then
    raise exception 'Invalid status transition';
  end if;
  allowed := case
    when auth.uid() = current_listing.owner_id and current_listing.status in ('draft','changes_requested') and target_status = 'submitted' then true
    when public.is_staff() and current_listing.status = 'submitted' and target_status = 'in_review' then true
    when public.is_staff() and current_listing.status = 'in_review' and target_status in ('changes_requested','approved','rejected') then true
    when public.is_staff() and current_listing.status = 'approved' and target_status = 'published' then true
    when public.is_staff() and target_status = 'archived' and current_listing.status <> 'archived' then true
    when public.is_staff() and current_listing.status = 'published' and target_status = 'approved' then true
    else false end;
  if not allowed then raise exception 'Invalid status transition'; end if;
  perform set_config('app.status_transition', 'allowed', true);
  update public.listings set
    status = target_status,
    published_at = case when target_status = 'published' then now() else published_at end,
    is_featured = case when target_status = 'published' then is_featured else false end,
    updated_at = now()
  where id = target_id;
  perform set_config('app.status_transition', '', true);
  insert into public.listing_status_history(listing_id, from_status, to_status, actor_id)
  values(target_id, current_listing.status, target_status, auth.uid());
end;
$$;

-- The legacy function must stay unavailable to application sessions.
revoke execute on function public.transition_listing(uuid,public.listing_status) from public,anon,authenticated;
commit;
