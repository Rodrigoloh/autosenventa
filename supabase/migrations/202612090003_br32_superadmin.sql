begin;
set local lock_timeout='5s';
alter table public.profiles add constraint profiles_superadmin_identity check (
 role<>'superadmin' or (id='5d97d998-572b-4f8f-b057-7257278e32ee' and username is not distinct from 'rodrigo'));
create function public.is_superadmin() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(auth.uid()='5d97d998-572b-4f8f-b057-7257278e32ee' and public.current_role()='superadmin',false)
$$;
create function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(public.current_role()='admin' or public.is_superadmin(),false)
$$;
create or replace function public.is_staff() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(public.current_role()='staff' or public.is_admin(),false)
$$;
revoke all on function public.is_superadmin(),public.is_admin() from public,anon;
grant execute on function public.is_superadmin(),public.is_admin() to authenticated,service_role;
create or replace function staff_ops_private.keep_last_admin() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.role in ('admin','superadmin') and new.role not in ('admin','superadmin') then
  perform pg_advisory_xact_lock(hashtextextended('staff-admin-role',0));
  if not exists(select 1 from public.profiles where role in ('admin','superadmin') and id<>old.id) then raise exception 'LAST_ADMIN'; end if;
 end if;
 return new;
end $$;
create or replace function public.guard_profile_role() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.role is distinct from new.role and (old.role='superadmin' or new.role='superadmin')
    and not coalesce(auth.uid()='5d97d998-572b-4f8f-b057-7257278e32ee' and public.is_superadmin(),false)
    and not (auth.uid() is null and current_user in ('postgres','supabase_admin')) then
    raise exception 'SUPERADMIN_ONLY';
  end if;
  if old.id is distinct from new.id then raise exception 'Profile id cannot be changed'; end if;
  if old.role is distinct from new.role and coalesce(current_setting('app.role_change', true), '') <> 'allowed' then
    raise exception 'Use set_user_role to change roles';
  end if;
  if old.username is distinct from new.username
    and coalesce(current_setting('app.username_assignment', true), '') <> 'allowed' then
    raise exception 'Use set_my_username to choose username';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create or replace function public.set_user_role(target_user uuid,target_role public.app_role,target_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); old_role public.app_role; reason_value text := nullif(trim(target_reason),'');
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  perform pg_advisory_xact_lock(hashtextextended('staff-admin-role',0));
  if not public.is_admin() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  if target_user is null or target_role is null or reason_value is null or char_length(reason_value)>500 then
    return jsonb_build_object('ok',false,'code','INVALID');
  end if;
  select p.role into old_role from public.profiles p where p.id=target_user for update;
  if not found then return jsonb_build_object('ok',false,'code','NOT_FOUND'); end if;
  if (target_role='superadmin' or old_role='superadmin') and
    (not public.is_superadmin() or target_user<>'5d97d998-572b-4f8f-b057-7257278e32ee') then
    return jsonb_build_object('ok',false,'code','FORBIDDEN');
  end if;
  if old_role in ('admin','superadmin') and target_role not in ('admin','superadmin')
    and not exists(select 1 from public.profiles where role in ('admin','superadmin') and id<>target_user) then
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

do $upgrade$
declare p record; original text; revised text;
begin
 for p in select oid from pg_proc where pronamespace='public'::regnamespace
  and proname in ('list_users_with_roles','get_seller_program_settings','update_seller_program_settings',
   'list_seller_applications','review_seller_application','get_seller_invite_stats','list_profile_moderation','mutate_spot_internal') loop
  original:=pg_get_functiondef(p.oid);
  revised:=replace(replace(replace(original,
    'public.current_role() is distinct from ''admin''','not public.is_admin()'),
    'public.current_role()<>''admin''','not public.is_admin()'),
    'public.current_role() <> ''admin''','not public.is_admin()');
  if original<>revised then execute revised; end if;
 end loop;
end $upgrade$;
create or replace function editorial_private.is_operator() returns boolean language sql stable security definer set search_path='' as $$
 select public.is_admin() and exists(select 1 from editorial_private.operator where user_id=auth.uid())
$$;
-- Bootstrap only the explicitly named existing account; no new user is created.
select set_config('app.role_change','allowed',true);
update public.profiles set role='superadmin' where id='5d97d998-572b-4f8f-b057-7257278e32ee' and username='rodrigo';
select set_config('app.role_change','',true);

alter table public.listing_status_history add column review_note text;
create function public.mark_superadmin_self_approval() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.to_status='published' and new.actor_id=auth.uid() and public.is_superadmin()
 and exists(select 1 from public.listings where id=new.listing_id and owner_id=new.actor_id) then
  new.review_note:='autoaprobado por superadmin';
 end if;
 return new;
end $$;
revoke all on function public.mark_superadmin_self_approval() from public,anon,authenticated;
create trigger mark_superadmin_self_approval before insert on public.listing_status_history
 for each row execute function public.mark_superadmin_self_approval();
create or replace function public.claim_listing_for_review(target_listing_id uuid)
returns table(success boolean, conflict_code text)
language plpgsql security definer set search_path = '' as $$
declare current_listing public.listings; started_time timestamptz := now();
begin
  if auth.uid() is null or not public.is_staff() then raise exception 'Staff role required'; end if;
  select * into current_listing from public.listings where id=target_listing_id for update;
  if current_listing.id is null then raise exception 'Listing not available'; end if;
  if current_listing.owner_id = auth.uid() and not public.is_superadmin() then
    return query select false, 'own_listing'::text; return;
  end if;
  if current_listing.status <> 'submitted' or current_listing.reviewer_id is not null then
    return query select false, 'already_claimed'::text; return;
  end if;
  perform set_config('app.status_transition','allowed',true);
  perform set_config('app.review_claim','allowed',true);
  update public.listings set status='in_review',reviewer_id=auth.uid(),review_started_at=started_time
  where id=target_listing_id;
  perform set_config('app.review_claim','',true);
  perform set_config('app.status_transition','',true);
  insert into public.listing_status_history(listing_id,from_status,to_status,actor_id,created_at)
  values(target_listing_id,'submitted','in_review',auth.uid(),started_time);
  return query select true, null::text;
end;
$$;
create or replace function public.decide_listing_review(
  target_listing_id uuid,
  target_decision text,
  target_message text default null
)
returns table(success boolean, conflict_code text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_listing public.listings;
  current_submission uuid;
  decided_time timestamptz := now();
  normalized_message text := nullif(trim(target_message), '');
  final_status public.listing_status;
begin
  if auth.uid() is null or not public.is_staff() then raise exception 'Staff role required'; end if;
  if target_decision not in ('approved', 'changes_requested', 'rejected') then raise exception 'Invalid review decision'; end if;
  if target_decision in ('changes_requested', 'rejected') and length(coalesce(normalized_message, '')) < 20 then
    return query select false, 'message_too_short'::text; return;
  end if;

  select * into current_listing from public.listings
  where id = target_listing_id for update;
  if current_listing.id is null then raise exception 'Listing not available'; end if;
  if current_listing.owner_id = auth.uid() and not public.is_superadmin() then
    return query select false, 'own_listing'::text; return;
  end if;
  if current_listing.status <> 'in_review' then return query select false, 'already_decided'::text; return; end if;
  if current_listing.reviewer_id <> auth.uid() and not public.is_admin() then
    return query select false, 'not_assigned'::text; return;
  end if;

  select id into current_submission from public.listing_submissions
  where listing_id = target_listing_id order by created_at desc, id desc limit 1 for update;
  if current_submission is null then raise exception 'Submission not available'; end if;
  begin
    insert into public.listing_review_decisions(submission_id, listing_id, reviewer_id, decision, message, created_at)
    values(current_submission, target_listing_id, auth.uid(), target_decision,
      case when target_decision = 'approved' then null else normalized_message end, decided_time);
  exception when unique_violation then
    return query select false, 'already_decided'::text; return;
  end;

  final_status := case when target_decision = 'approved' then 'published'::public.listing_status
    else target_decision::public.listing_status end;
  perform set_config('app.status_transition', 'allowed', true);
  perform set_config('app.review_claim', 'allowed', true);
  update public.listings
  set status = final_status,
      published_at = case when final_status = 'published' then coalesce(published_at, decided_time) else published_at end,
      reviewer_id = case when final_status = 'published' then reviewer_id else null end,
      review_started_at = case when final_status = 'published' then review_started_at else null end
  where id = target_listing_id;
  perform set_config('app.review_claim', '', true);
  perform set_config('app.status_transition', '', true);

  insert into public.listing_status_history(listing_id, from_status, to_status, actor_id, created_at)
  values(target_listing_id, 'in_review', final_status, auth.uid(), decided_time);
  return query select true, null::text;
end;
$$;
commit;
