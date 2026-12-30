begin;
set local lock_timeout='5s';

alter table seller_access_private.settings
  add column staff_founder_limit integer not null default 50 check(staff_founder_limit between 0 and 1000),
  add column invite_example_listing_id uuid references public.listings on delete set null;
alter table seller_access_private.settings alter column founder_limit set default 10;
update seller_access_private.settings set founder_limit=10;

alter table seller_access_private.invites
  drop constraint invites_issuer_id_fkey,
  alter column issuer_id drop not null,
  add foreign key(issuer_id) references public.profiles on delete set null,
  add column kind text not null default 'seller' check(kind in ('seller','seller_founder','staff_founder')),
  add column founder_series text generated always as
    (case kind when 'seller_founder' then 'VF' when 'staff_founder' then 'EF' end) stored,
  add column founder_number integer check(founder_number>0),
  add column car_label text check(length(car_label)<=40 and kind<>'staff_founder'),
  add column invitee_name text,
  add column messenger_url text,
  add column phone text,
  add column internal_note text,
  add column opened_at timestamptz,
  add column revoked_at timestamptz,
  add check((kind='seller')=(founder_number is null)),
  add check(revoked_at is null or redeemed_at is null);
create index invite_reservations on seller_access_private.invites(founder_series,founder_number,expires_at)
  where revoked_at is null;
create unique index invite_final_numbers on seller_access_private.invites(founder_series,founder_number)
  where redeemed_at is not null;

-- Keep historical seller numbers. EF membership does not grant seller access.
create table seller_access_private.founders (
  user_id uuid unique references public.profiles on delete set null,
  founder_series text not null check(founder_series in ('VF','EF')),
  founder_number integer not null check(founder_number>0),
  primary key(founder_series,founder_number)
);
alter table seller_access_private.founders enable row level security;
revoke all on seller_access_private.founders from public,anon,authenticated;
insert into seller_access_private.founders
select user_id,'VF',founder_number from seller_access_private.access where founder_number is not null;

create function seller_access_private.folio(series text,n integer) returns text
language sql immutable strict set search_path='' as $$
  select series||'-'||case when n<10 then '0' else '' end||n
$$;

-- Every reservation, renewal and approval takes the same transaction lock.
create function seller_access_private.available(series text, wanted integer default null) returns integer
language plpgsql set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('seller-founders',0));
  return (select min(n) from seller_access_private.settings s
    cross join lateral generate_series(1,case series when 'VF' then s.founder_limit when 'EF' then s.staff_founder_limit end) n
    where (wanted is null or wanted=n)
    and not exists(select from seller_access_private.founders f where f.founder_series=series and f.founder_number=n)
    and not exists(select from seller_access_private.invites i where i.founder_series=series and i.founder_number=n
      and i.revoked_at is null and (i.redeemed_at is not null or i.expires_at>clock_timestamp())));
end $$;

create function public.next_invite_number(target_type text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare series text; n integer;
begin
  if not public.is_staff() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  if target_type is null or target_type not in ('seller','seller_founder','staff_founder') then
    return jsonb_build_object('ok',false,'code','INVALID');
  end if;
  series:=case target_type when 'seller_founder' then 'VF' when 'staff_founder' then 'EF' end;
  if series is not null then
    n:=seller_access_private.available(series);
    if n is null then return jsonb_build_object('ok',false,'code','FOUNDER_LIMIT_REACHED','founderSeries',series); end if;
  end if;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('type',target_type,'founderSeries',series,
    'founderNumber',n,'folio',seller_access_private.folio(series,n)));
end $$;

create function seller_access_private.issued(i seller_access_private.invites) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('ok',true,'data',jsonb_build_object('id',i.id,'type',i.kind,
    'founderSeries',i.founder_series,'founderNumber',i.founder_number,
    'folio',seller_access_private.folio(i.founder_series,i.founder_number),
    'code',c,'link','/invitacion/'||c,'expiresAt',i.expires_at))
  from seller_access_private.invite_code(i.id) c
$$;

create function public.issue_invite(target_type text,car_label text default null,invitee_name text default null,
  messenger_url text default null,phone text default null,internal_note text default null,expires_at timestamptz default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare number_result jsonb; token uuid:=gen_random_uuid(); i seller_access_private.invites;
begin
  if not public.is_admin() or (target_type='staff_founder' and not public.is_superadmin()) then
    return jsonb_build_object('ok',false,'code','FORBIDDEN');
  end if;
  car_label:=nullif(trim(car_label),'');
  if length(car_label)>40 or (target_type='staff_founder' and car_label is not null)
    or expires_at<=clock_timestamp() or not isfinite(expires_at) then
    return jsonb_build_object('ok',false,'code','INVALID');
  end if;
  number_result:=public.next_invite_number(target_type);
  if not (number_result->>'ok')::boolean then return number_result; end if;
  insert into seller_access_private.invites(id,issuer_id,digest,kind,founder_number,car_label,invitee_name,
    messenger_url,phone,internal_note,expires_at)
  values(token,auth.uid(),extensions.digest(seller_access_private.invite_code(token),'sha256'),target_type,
    (number_result#>>'{data,founderNumber}')::integer,car_label,invitee_name,messenger_url,phone,internal_note,
    coalesce(expires_at,now()+interval '14 days')) returning * into i;
  return seller_access_private.issued(i);
end $$;

create function public.list_invites(target_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.is_staff() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('items',coalesce((
    select jsonb_agg(jsonb_build_object('id',id,'type',kind,'folio',seller_access_private.folio(founder_series,founder_number),
      'inviteeName',invitee_name,'carLabel',car_label,'phone',phone,'messengerUrl',messenger_url,'internalNote',internal_note,
      'issuedAt',issued_at,'openedAt',opened_at,'acceptedAt',redeemed_at,'expiresAt',expires_at,'revokedAt',revoked_at,
      'status',case when revoked_at is not null then 'revocada' when redeemed_at is not null then 'aceptada'
        when expires_at<=now() then 'vencida' when opened_at is not null then 'abierta' else 'enviada' end)
      order by issued_at desc,id)
    from (select * from seller_access_private.invites order by issued_at desc,id limit 50 offset greatest(target_offset,0)) i
  ),'[]'::jsonb),'total',(select count(*) from seller_access_private.invites)));
end $$;

create function public.manage_invite(target_id uuid,target_action text,expires_at timestamptz default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare i seller_access_private.invites;
begin
  if not public.is_admin() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  perform pg_advisory_xact_lock(hashtextextended('seller-founders',0));
  select * into i from seller_access_private.invites where id=target_id for update;
  if not found then return jsonb_build_object('ok',false,'code','NOT_FOUND'); end if;
  if i.kind='staff_founder' and not public.is_superadmin() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  if i.redeemed_at is not null or i.revoked_at is not null then return jsonb_build_object('ok',false,'code','CONFLICT'); end if;
  if target_action='revoke' then
    update seller_access_private.invites set revoked_at=now() where id=i.id;
    return jsonb_build_object('ok',true);
  end if;
  if target_action is distinct from 'resend' or expires_at<=clock_timestamp() or not isfinite(expires_at) then
    return jsonb_build_object('ok',false,'code','INVALID');
  end if;
  if i.founder_number is not null and i.expires_at<=clock_timestamp()
    and seller_access_private.available(i.founder_series,i.founder_number) is null then
    return jsonb_build_object('ok',false,'code','NUMBER_UNAVAILABLE');
  end if;
  update seller_access_private.invites set expires_at=coalesce($3,now()+interval '14 days') where id=i.id returning * into i;
  return seller_access_private.issued(i);
end $$;

create or replace function public.get_my_seller_access()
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
    'inviteAllowance',case when public.is_admin() then cfg.invite_limit else 0 end,
    'activeLimit',cfg.active_limit,'activeCount',(select count(*) from public.listings where owner_id=actor and status in ('submitted','in_review','changes_requested','approved','published','paused')),
    'application',case when request.id is not null then jsonb_build_object('id',request.id,'status',request.status,
      'submittedAt',request.submitted_at,'reviewedAt',request.reviewed_at,'reason',request.decision_reason) end));
end $$;
create or replace function public.review_seller_application(target_id uuid,target_decision text,target_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); request seller_access_private.applications; next_founder integer;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if not public.is_admin() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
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
    if not exists(select from seller_access_private.founders where user_id=request.user_id) then
      next_founder:=seller_access_private.available('VF');
      if next_founder is not null then
        insert into seller_access_private.founders values(request.user_id,'VF',next_founder);
      end if;
    end if;
    insert into seller_access_private.access(user_id,source,granted_by,founder_number)
    values(request.user_id,'staff',actor,next_founder);
  end if;
  update seller_access_private.applications set status=target_decision,reviewed_at=now(),reviewed_by=actor,
    decision_reason=nullif(trim(target_reason),'') where id=request.id;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('id',request.id,'status',target_decision));
end $$;
create or replace function public.get_my_seller_invites()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid := auth.uid(); results jsonb;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'issuedAt',issued_at,'expiresAt',expires_at,'redeemedAt',redeemed_at,
    'code',case when revoked_at is null and redeemed_at is null and expires_at>now() then seller_access_private.invite_code(id) end)
    order by issued_at,id),'[]'::jsonb) into results from seller_access_private.invites where issuer_id=actor;
  return jsonb_build_object('ok',true,'data',results);
end $$;

create or replace function public.issue_seller_invites()
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); cfg seller_access_private.settings; remaining integer; invite_id uuid; raw_code text; issued seller_access_private.invites; result jsonb := '[]'::jsonb;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  perform pg_advisory_xact_lock(hashtextextended('seller-access:'||actor,0));
  if not public.is_admin() then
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

create or replace function public.redeem_seller_invite(target_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); invite seller_access_private.invites; old_role public.app_role;
begin
  if actor is null then return jsonb_build_object('ok',false,'code','AUTH_REQUIRED'); end if;
  if not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) then
    return jsonb_build_object('ok',false,'code','EMAIL_UNCONFIRMED');
  end if;
  if target_code is null or target_code !~ '^[0-9a-fA-F]{48}$' then return jsonb_build_object('ok',false,'code','INVALID_INVITE'); end if;
  perform pg_advisory_xact_lock(hashtextextended('seller-access:'||actor,0));
  perform pg_advisory_xact_lock(hashtextextended('seller-founders',0));
  select * into invite from seller_access_private.invites where digest=extensions.digest(lower(target_code),'sha256') for update;
  if invite.redeemed_by=actor then return public.get_my_seller_access(); end if;
  if not seller_access_private.consume('redeem',actor::text,20,3600) then
    return jsonb_build_object('ok',false,'code','RATE_LIMITED','retryAfterSeconds',3600-extract(epoch from now())::bigint%3600);
  end if;
  if invite.id is null or invite.issuer_id is null or invite.issuer_id=actor or invite.revoked_at is not null then return jsonb_build_object('ok',false,'code','INVALID_INVITE'); end if;
  if invite.redeemed_at is not null then return jsonb_build_object('ok',false,'code','INVALID_INVITE'); end if;
  if invite.expires_at<=clock_timestamp() then return jsonb_build_object('ok',false,'code','EXPIRED_INVITE'); end if;
  if invite.founder_number is not null and exists(select from seller_access_private.founders where user_id=actor) then
    return jsonb_build_object('ok',false,'code','ALREADY_FOUNDER');
  end if;
  if invite.kind='staff_founder' then
    select role into old_role from public.profiles where id=actor for update;
    if old_role in ('admin','superadmin') then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
    if old_role='user' then
      perform set_config('app.role_change','allowed',true);
      update public.profiles set role='staff' where id=actor;
      perform set_config('app.role_change','',true);
      insert into staff_ops_private.role_audit(actor_id,user_id,previous_role,next_role,reason)
      values(invite.issuer_id,actor,old_role,'staff','Invitación EF '||invite.id);
    end if;
  else
    if invite.kind='seller' and exists(select from seller_access_private.access where user_id=actor) then
      return jsonb_build_object('ok',false,'code','ALREADY_APPROVED');
    end if;
    if exists(select from seller_access_private.applications where user_id=actor and status='pending') then
      return jsonb_build_object('ok',false,'code','PENDING');
    end if;
    insert into seller_access_private.access(user_id,source,granted_by,founder_number)
    values(actor,'invite',invite.issuer_id,invite.founder_number)
    on conflict(user_id) do update set founder_number=excluded.founder_number;
  end if;
  if invite.founder_number is not null then
    insert into seller_access_private.founders values(actor,invite.founder_series,invite.founder_number);
  end if;
  update seller_access_private.invites set redeemed_by=actor,redeemed_at=now() where id=invite.id;
  return public.get_my_seller_access();
end $$;


create function public.get_founder_badge(target_username text) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('type',case f.founder_series when 'VF' then 'seller_founder' else 'staff_founder' end,
    'founderSeries',f.founder_series,'founderNumber',f.founder_number,
    'label',case f.founder_series when 'VF' then 'Vendedor fundador' else 'Equipo fundador' end
      ||' No. '||substr(seller_access_private.folio(f.founder_series,f.founder_number),4))
  from seller_access_private.founders f join public.profiles p on p.id=f.user_id
  where p.username=lower(trim(target_username))
$$;

create function seller_access_private.public_card(target_id uuid) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('id',l.id,'folio',l.folio,'title',l.title,'priceMxn',l.price_mxn,'city',l.city,
    'cover',(select jsonb_build_object('url','/api/portada/'||l.id,
      'width',coalesce((m.variants#>>'{card,width}')::int,m.width),
      'height',coalesce((m.variants#>>'{card,height}')::int,m.height))
      from public.listing_media m where m.listing_id=l.id and m.deletion_started_at is null
      and m.width>0 and m.height>0 order by m.is_cover desc,m.sort_order,m.id limit 1))
  from public.listings l left join public.brands b on b.id=l.brand_id
  where l.id=target_id and l.status='published' and l.deletion_started_at is null
    and concat_ws(' ',b.name,l.brand_text,l.model_text,l.title) !~* '\mTst\M'
$$;

create function public.set_invite_example_listing(target_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  if not public.is_staff() then return jsonb_build_object('ok',false,'code','FORBIDDEN'); end if;
  if target_id is not null and seller_access_private.public_card(target_id) is null then
    return jsonb_build_object('ok',false,'code','INVALID_LISTING');
  end if;
  update seller_access_private.settings set invite_example_listing_id=target_id where singleton;
  return jsonb_build_object('ok',true,'data',target_id);
end $$;

create function public.get_invite_preview(code text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare i seller_access_private.invites;
begin
  if code ~ '^[0-9a-fA-F]{48}$' then
    select * into i from seller_access_private.invites where digest=extensions.digest(lower(code),'sha256');
  end if;
  if i.id is null or i.revoked_at is not null or (i.issuer_id is null and i.redeemed_at is null) then
    return jsonb_build_object('status','invalid');
  end if;
  if i.opened_at is null then
    update seller_access_private.invites set opened_at=now() where id=i.id and opened_at is null;
  end if;
  return jsonb_build_object('status',case when i.redeemed_at is not null then 'used'
    when i.expires_at<=now() then 'expired' else 'valid' end,'type',i.kind,'carLabel',i.car_label,
    'founderSeries',i.founder_series,'founderNumber',i.founder_number,'expiresAt',i.expires_at,
    'redeemedByMe',coalesce(i.redeemed_by=auth.uid(),false),
    'exampleListing',(select seller_access_private.public_card(invite_example_listing_id) from seller_access_private.settings));
end $$;

revoke all on all functions in schema seller_access_private from public,anon,authenticated;
revoke all on function public.next_invite_number(text),public.issue_invite(text,text,text,text,text,text,timestamptz),
  public.manage_invite(uuid,text,timestamptz),public.list_invites(integer),public.set_invite_example_listing(uuid),
  public.get_founder_badge(text),public.get_invite_preview(text) from public,anon,authenticated;
grant execute on function public.next_invite_number(text),public.issue_invite(text,text,text,text,text,text,timestamptz),
  public.manage_invite(uuid,text,timestamptz),public.list_invites(integer),public.set_invite_example_listing(uuid) to authenticated;
grant execute on function public.get_founder_badge(text),public.get_invite_preview(text) to anon,authenticated,service_role;
commit;
