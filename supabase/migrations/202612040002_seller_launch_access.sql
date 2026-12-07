begin;
set local lock_timeout = '5s';
create extension if not exists pgcrypto with schema extensions;

create schema seller_access_private;
revoke all on schema seller_access_private from public, anon, authenticated;

create table seller_access_private.settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  invite_limit integer not null default 3 check (invite_limit between 0 and 50),
  invite_days integer not null default 14 check (invite_days between 1 and 90),
  weekly_limit integer not null default 20 check (weekly_limit between 1 and 100000),
  active_limit integer not null default 3 check (active_limit between 1 and 1000),
  founder_counter integer not null default 0 check (founder_counter >= 0),
  founder_limit integer not null default 50 check (founder_limit between 0 and 1000),
  registration_limit integer not null default 10 check (registration_limit between 1 and 1000),
  application_limit integer not null default 3 check (application_limit between 1 and 100),
  message_limit integer not null default 8 check (message_limit between 1 and 1000)
);
insert into seller_access_private.settings default values;

create table seller_access_private.access (
  user_id uuid primary key references public.profiles on delete cascade,
  source text not null check (source in ('staff','invite','legacy')),
  granted_at timestamptz not null default now(),
  granted_by uuid references public.profiles on delete set null,
  founder_number integer unique check (founder_number > 0)
);
insert into seller_access_private.access(user_id, source)
select distinct owner_id,'legacy' from public.listings
where status in ('submitted','in_review','changes_requested','approved','published','paused');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('seller-applications','seller-applications',false,4194304,array['image/webp']);

create table seller_access_private.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  brand text not null check(length(brand) between 1 and 80),
  model text not null check(length(model) between 1 and 80),
  model_year smallint not null check(model_year between 1886 and 2150),
  city text not null check(length(city) between 1 and 100),
  description text not null check(length(description) between 20 and 600),
  photo_path text unique not null,
  status text not null default 'pending' check(status in ('pending','approved','rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles on delete set null,
  decision_reason text,
  check ((status = 'pending') = (reviewed_at is null))
);
create unique index seller_application_pending on seller_access_private.applications(user_id) where status='pending';
create index seller_application_queue on seller_access_private.applications(status,submitted_at,id);

create table seller_access_private.invite_key (
  singleton boolean primary key default true check(singleton),
  secret bytea not null default extensions.gen_random_bytes(32)
);
alter table seller_access_private.invite_key enable row level security;
insert into seller_access_private.invite_key default values;

create function seller_access_private.invite_code(invite_id uuid)
returns text language sql stable set search_path='' as $$
  select left(encode(extensions.hmac(convert_to(invite_id::text,'UTF8'),secret,'sha256'),'hex'),48)
  from seller_access_private.invite_key
$$;

create table seller_access_private.invites (
  id uuid primary key default gen_random_uuid(),
  issuer_id uuid not null references public.profiles on delete cascade,
  digest bytea not null unique,
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  redeemed_at timestamptz,
  redeemed_by uuid references public.profiles on delete set null,
  check(expires_at > issued_at)
);
create index seller_invite_issuer on seller_access_private.invites(issuer_id);

create table seller_access_private.first_publications (
  listing_id uuid primary key,
  published_at timestamptz not null
);
create index seller_first_publication_time on seller_access_private.first_publications(published_at);
insert into seller_access_private.first_publications
select id,published_at from public.listings where published_at is not null;

create table seller_access_private.rate (
  scope text not null,
  subject text not null,
  window_number bigint not null,
  usage integer not null check(usage > 0),
  primary key(scope,subject)
);

alter table seller_access_private.settings enable row level security;
alter table seller_access_private.access enable row level security;
alter table seller_access_private.applications enable row level security;
alter table seller_access_private.invites enable row level security;
alter table seller_access_private.first_publications enable row level security;
alter table seller_access_private.rate enable row level security;

create function seller_access_private.consume(scope_key text, subject_key text, max_uses integer, seconds integer)
returns boolean language plpgsql set search_path='' as $$
declare current_window bigint := floor(extract(epoch from now())/seconds); accepted integer;
begin
  insert into seller_access_private.rate(scope,subject,window_number,usage) values(scope_key,subject_key,current_window,1)
  on conflict(scope,subject) do update
    set usage=case when rate.window_number=excluded.window_number then rate.usage+1 else 1 end,
        window_number=excluded.window_number
    where rate.window_number<>excluded.window_number or rate.usage < max_uses
  returning usage into accepted;
  return accepted is not null;
end $$;

create function public.consume_seller_signup_rate(target_hash text)
returns boolean language plpgsql security definer set search_path='' as $$
declare cfg seller_access_private.settings;
begin
  if target_hash is null or target_hash !~ '^[0-9a-f]{64}$' then return false; end if;
  select * into cfg from seller_access_private.settings;
  return not cfg.enabled or seller_access_private.consume('registration',target_hash,cfg.registration_limit,3600);
end $$;

create function public.get_my_seller_access()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid := auth.uid(); cfg seller_access_private.settings; grant_row seller_access_private.access; request seller_access_private.applications;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  select * into cfg from seller_access_private.settings;
  select * into grant_row from seller_access_private.access where user_id=actor;
  select * into request from seller_access_private.applications where user_id=actor order by submitted_at desc,id desc limit 1;
  return jsonb_build_object('ok',true,'data',jsonb_build_object(
    'programEnabled',cfg.enabled,'canCreateListing',not cfg.enabled or grant_row.user_id is not null,
    'source',grant_row.source,'isFoundingSeller',grant_row.founder_number is not null,
    'inviteAllowance',case when grant_row.source='staff' then cfg.invite_limit else 0 end,
    'activeLimit',cfg.active_limit,'activeCount',(select count(*) from public.listings where owner_id=actor and status in ('submitted','in_review','changes_requested','approved','published','paused')),
    'application',case when request.id is not null then jsonb_build_object('id',request.id,'status',request.status,
      'submittedAt',request.submitted_at,'reviewedAt',request.reviewed_at,'reason',request.decision_reason) end));
end $$;

create function public.apply_to_sell(target_brand text,target_model text,target_year integer,target_city text,target_description text,target_photo text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); cfg seller_access_private.settings; request_id uuid;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) then
    return jsonb_build_object('ok',false,'code','EMAIL_UNCONFIRMED');
  end if;
  if coalesce(length(trim(target_brand)),0) not between 1 and 80 or coalesce(length(trim(target_model)),0) not between 1 and 80
     or target_year is null or target_year not between 1886 and extract(year from current_date)::int+1
     or coalesce(length(trim(target_city)),0) not between 1 and 100
     or coalesce(length(trim(target_description)),0) not between 20 and 600
     or not exists(select 1 from storage.objects where bucket_id='seller-applications' and name=target_photo
       and storage.foldername(name)=array[actor::text]) then
    return jsonb_build_object('ok',false,'code','INVALID');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('seller-access:'||actor,0));
  if exists(select 1 from seller_access_private.access where user_id=actor) then return jsonb_build_object('ok',false,'code','ALREADY_APPROVED'); end if;
  if exists(select 1 from seller_access_private.applications where user_id=actor and status='pending') then return jsonb_build_object('ok',false,'code','PENDING'); end if;
  select * into cfg from seller_access_private.settings;
  if not seller_access_private.consume('application',actor::text,cfg.application_limit,86400) then
    return jsonb_build_object('ok',false,'code','RATE_LIMITED','retryAfterSeconds',86400-extract(epoch from now())::bigint%86400);
  end if;
  insert into seller_access_private.applications(user_id,brand,model,model_year,city,description,photo_path)
  values(actor,trim(target_brand),trim(target_model),target_year,trim(target_city),trim(target_description),target_photo)
  on conflict do nothing returning id into request_id;
  if request_id is null then return jsonb_build_object('ok',false,'code','CONFLICT'); end if;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('id',request_id,'status','pending'));
end $$;

create function public.list_seller_applications(target_status text default 'pending',target_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare results jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if not public.is_staff() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  if target_status is null or target_status not in ('pending','approved','rejected') or target_offset is null or target_offset<0 then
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

create function public.review_seller_application(target_id uuid,target_decision text,target_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); request seller_access_private.applications; next_founder integer; maximum integer;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if not public.is_staff() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  if target_decision is null or target_decision not in ('approved','rejected')
    or coalesce(length(trim(target_reason)),0)>1000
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

create function public.get_my_seller_invites()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid := auth.uid(); results jsonb;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'issuedAt',issued_at,'expiresAt',expires_at,'redeemedAt',redeemed_at,
    'code',case when redeemed_at is null and expires_at>now() then seller_access_private.invite_code(id) end)
    order by issued_at,id),'[]'::jsonb) into results from seller_access_private.invites where issuer_id=actor;
  return jsonb_build_object('ok',true,'data',results);
end $$;

create function public.issue_seller_invites()
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); cfg seller_access_private.settings; remaining integer; invite_id uuid; raw_code text; issued seller_access_private.invites; result jsonb := '[]'::jsonb;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  perform pg_advisory_xact_lock(hashtextextended('seller-access:'||actor,0));
  if not exists(select 1 from seller_access_private.access where user_id=actor and source='staff') then
    return jsonb_build_object('ok',false,'code','FORBIDDEN');
  end if;
  select * into cfg from seller_access_private.settings;
  select greatest(0,cfg.invite_limit-count(*)) into remaining from seller_access_private.invites where issuer_id=actor;
  for position in 1..remaining loop
    invite_id := gen_random_uuid();
    raw_code := seller_access_private.invite_code(invite_id);
    insert into seller_access_private.invites(id,issuer_id,digest,expires_at) values
      (invite_id,actor,extensions.digest(raw_code,'sha256'),now()+make_interval(days=>cfg.invite_days)) returning * into issued;
    result := result || jsonb_build_array(jsonb_build_object('id',issued.id,'code',raw_code,'expiresAt',issued.expires_at));
  end loop;
  return jsonb_build_object('ok',true,'data',result);
end $$;

create function public.redeem_seller_invite(target_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); invite seller_access_private.invites; cfg seller_access_private.settings;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) then
    return jsonb_build_object('ok',false,'code','EMAIL_UNCONFIRMED');
  end if;
  select * into cfg from seller_access_private.settings;
  if not seller_access_private.consume('redeem',actor::text,20,3600) then return jsonb_build_object('ok',false,'code','RATE_LIMITED','retryAfterSeconds',3600-extract(epoch from now())::bigint%3600); end if;
  if target_code is null or target_code !~ '^[0-9a-fA-F]{48}$' then return jsonb_build_object('ok',false,'code','INVALID_INVITE'); end if;
  perform pg_advisory_xact_lock(hashtextextended('seller-access:'||actor,0));
  select * into invite from seller_access_private.invites where digest=extensions.digest(lower(target_code),'sha256') for update;
  if invite.id is null or invite.issuer_id=actor then return jsonb_build_object('ok',false,'code','INVALID_INVITE'); end if;
  if invite.redeemed_by=actor then return public.get_my_seller_access(); end if;
  if invite.redeemed_at is not null then return jsonb_build_object('ok',false,'code','INVALID_INVITE'); end if;
  if invite.expires_at<=now() then return jsonb_build_object('ok',false,'code','EXPIRED_INVITE'); end if;
  if exists(select 1 from seller_access_private.access where user_id=actor) then return jsonb_build_object('ok',false,'code','ALREADY_APPROVED'); end if;
  if exists(select 1 from seller_access_private.applications where user_id=actor and status='pending') then return jsonb_build_object('ok',false,'code','PENDING'); end if;
  insert into seller_access_private.access(user_id,source,granted_by) values(actor,'invite',invite.issuer_id);
  update seller_access_private.invites set redeemed_by=actor,redeemed_at=now() where id=invite.id;
  return public.get_my_seller_access();
end $$;

create function public.get_founding_seller(target_username text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from seller_access_private.access a join public.profiles p on p.id=a.user_id
    where p.username=lower(trim(target_username)) and a.founder_number is not null)
$$;

create table seller_access_private.weekly_queue (
  listing_id uuid primary key references public.listings on delete cascade,
  queued_at timestamptz not null
);
create index seller_weekly_queue_order on seller_access_private.weekly_queue(queued_at,listing_id);
alter table seller_access_private.weekly_queue enable row level security;

create function seller_access_private.week_start()
returns timestamp language sql stable set search_path='' as $$
  select date_trunc('week',now() at time zone 'America/Mexico_City')
$$;

create function seller_access_private.slots_left(weekly_limit integer)
returns integer language sql stable set search_path='' as $$
  select greatest(0,weekly_limit-count(*)::integer)
  from seller_access_private.first_publications
  where published_at >= seller_access_private.week_start() at time zone 'America/Mexico_City'
$$;

create function public.get_weekly_queue(target_ids uuid[])
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid := auth.uid(); remaining integer; limit_per_week integer; result jsonb;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if target_ids is null or cardinality(target_ids)>100 then return jsonb_build_object('ok',false,'code','INVALID'); end if;
  select weekly_limit into limit_per_week from seller_access_private.settings where enabled;
  if limit_per_week is null then return jsonb_build_object('ok',true,'data','[]'::jsonb); end if;
  remaining := seller_access_private.slots_left(limit_per_week);
  with ranked as (
    select q.listing_id,q.queued_at,l.owner_id,row_number() over(order by q.queued_at,q.listing_id)-1 as ahead
    from seller_access_private.weekly_queue q join public.listings l on l.id=q.listing_id
    where l.status in ('submitted','in_review') and l.deletion_started_at is null
  )
  select coalesce(jsonb_agg(jsonb_build_object('listingId',listing_id,'queuedAt',queued_at,'opensAt',
    (seller_access_private.week_start() + make_interval(weeks=>case when ahead<remaining then 0
      else ((ahead-remaining)/limit_per_week)::integer+1 end)) at time zone 'America/Mexico_City')
    order by queued_at,listing_id),'[]'::jsonb) into result
  from ranked where owner_id=actor and listing_id=any(target_ids);
  return jsonb_build_object('ok',true,'data',result);
end $$;

create function seller_access_private.guard_listing()
returns trigger language plpgsql security definer set search_path='' as $$
declare cfg seller_access_private.settings; previous_active boolean := false;
  needs_first_publication boolean; first_in_queue uuid; remaining integer;
begin
  if tg_op='UPDATE' then
    if new.status=old.status then return new; end if;
    previous_active := old.status in ('submitted','in_review','changes_requested','approved','published','paused');
  end if;
  select * into cfg from seller_access_private.settings;
  if cfg.enabled and (tg_op='INSERT' or new.status in ('submitted','in_review','changes_requested','approved','published','paused') and not previous_active) then
    perform pg_advisory_xact_lock(hashtextextended('seller-access:'||new.owner_id,0));
    if not exists(select 1 from seller_access_private.access where user_id=new.owner_id) then
      raise exception 'SELLER_ACCESS_REQUIRED';
    end if;
    if new.status in ('submitted','in_review','changes_requested','approved','published','paused') and
      (select count(*) from public.listings where owner_id=new.owner_id and id<>new.id
        and status in ('submitted','in_review','changes_requested','approved','published','paused'))>=cfg.active_limit then
      raise exception 'SELLER_ACTIVE_LIMIT';
    end if;
  end if;
  needs_first_publication := not exists(
    select 1 from seller_access_private.first_publications where listing_id=new.id
  );
  if cfg.enabled and needs_first_publication and new.status in ('submitted','in_review','published') then
    perform pg_advisory_xact_lock(hashtextextended('seller-weekly-publications',0));
    remaining := seller_access_private.slots_left(cfg.weekly_limit);
    if new.status='published' then
      if remaining=0 then raise exception 'SELLER_WEEKLY_LIMIT'; end if;
      -- At rollover outstanding queue entries retain their priority.
      select q.listing_id into first_in_queue
      from seller_access_private.weekly_queue q join public.listings l on l.id=q.listing_id
      where (l.status in ('submitted','in_review') or l.id=new.id) and l.deletion_started_at is null
      order by q.queued_at,q.listing_id limit 1;
      if first_in_queue is not null and first_in_queue<>new.id then raise exception 'SELLER_WEEKLY_QUEUE_ORDER'; end if;
    elsif remaining=0 or exists(select 1 from seller_access_private.weekly_queue) then
      insert into seller_access_private.weekly_queue(listing_id,queued_at)
      values(new.id,coalesce(new.submitted_at,now())) on conflict do nothing;
    end if;
  end if;
  if new.status not in ('submitted','in_review') then
    delete from seller_access_private.weekly_queue where listing_id=new.id;
  end if;
  if new.status='published' and needs_first_publication then
    insert into seller_access_private.first_publications(listing_id,published_at)
    values(new.id,coalesce(new.published_at,now()));
  end if;
  return new;
end $$;

-- An AFTER trigger permits recording a just-inserted listing in the ledger atomically.
create trigger seller_program_guard after insert or update of status on public.listings
for each row execute function seller_access_private.guard_listing();

create function seller_access_private.guard_message()
returns trigger language plpgsql security definer set search_path='' as $$
declare cfg seller_access_private.settings;
begin
  select * into cfg from seller_access_private.settings;
  if cfg.enabled and not seller_access_private.consume('message',new.author_id::text,cfg.message_limit,300) then
    raise exception 'SELLER_MESSAGE_RATE_LIMITED';
  end if;
  return new;
end $$;
create trigger seller_program_message_guard before insert on public.listing_comments
for each row execute function seller_access_private.guard_message();

revoke all on all functions in schema seller_access_private from public, anon, authenticated;
revoke all on function public.consume_seller_signup_rate(text),public.get_my_seller_access(),
  public.apply_to_sell(text,text,integer,text,text,text),public.list_seller_applications(text,integer),
  public.review_seller_application(uuid,text,text),public.get_my_seller_invites(),public.issue_seller_invites(),
  public.redeem_seller_invite(text),public.get_founding_seller(text) from public, anon, authenticated;
grant execute on function public.consume_seller_signup_rate(text) to service_role;
grant execute on function public.get_my_seller_access(),public.apply_to_sell(text,text,integer,text,text,text),
  public.list_seller_applications(text,integer),public.review_seller_application(uuid,text,text),public.get_my_seller_invites(),
  public.issue_seller_invites(),public.redeem_seller_invite(text) to authenticated;
grant execute on function public.get_founding_seller(text) to anon, authenticated;

revoke all on function public.get_weekly_queue(uuid[]) from public,anon,authenticated;
grant execute on function public.get_weekly_queue(uuid[]) to authenticated;
commit;
