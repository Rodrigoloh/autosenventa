create table public.spots (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.profiles(id) on delete restrict,
 slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 100),
 published_revision_id uuid,
 hidden boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.spot_revisions (
 id uuid primary key default gen_random_uuid(),
 spot_id uuid not null references public.spots(id) on delete cascade,
 status text not null default 'draft' check (status in ('draft','submitted','in_review','changes_requested','approved','rejected')),
 reviewer_id uuid references public.profiles(id) on delete restrict,
 title text not null check (length(btrim(title)) between 1 and 120),
 description text not null check (length(btrim(description)) between 1 and 4000),
 category text not null check (category in ('museum','track','venue','shop','other')),
 city text not null check (length(btrim(city)) between 1 and 100),
 region text not null check (length(btrim(region)) between 1 and 100),
 address text check (length(address) <= 250),
 latitude numeric check (latitude between -90 and 90),
 longitude numeric check (longitude between -180 and 180),
 check ((latitude is null) = (longitude is null)),
 updated_at timestamptz not null default now(),
 unique (spot_id,id)
);
alter table public.spots add foreign key (id,published_revision_id) references public.spot_revisions(spot_id,id);
create unique index spot_one_open_revision on public.spot_revisions(spot_id) where status in ('draft','submitted','in_review','changes_requested');
create table public.spot_media (
 id uuid primary key default gen_random_uuid(),
 revision_id uuid not null references public.spot_revisions(id) on delete cascade,
 storage_path text not null unique,
 alt_text text not null check (length(btrim(alt_text)) between 1 and 200),
 sort_order integer not null check (sort_order between 0 and 7),
 unique(revision_id,sort_order)
);
create table public.spot_favorites (
 spot_id uuid not null references public.spots(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 primary key (spot_id,user_id)
);
create table public.spot_reports (
 id uuid primary key default gen_random_uuid(),
 spot_id uuid not null references public.spots(id) on delete cascade,
 reporter_id uuid not null references public.profiles(id) on delete cascade,
 reason text not null check (reason in ('privacy','incorrect','spam','rights','other')),
 details text check (length(details) <= 1000),
 status text not null default 'pending' check (status in ('pending','dismissed','actioned')),
 created_at timestamptz not null default now(),
 unique(spot_id,reporter_id,reason)
);
create table public.spot_audit (
 id bigint generated always as identity primary key,
 spot_id uuid not null references public.spots(id) on delete restrict,
 revision_id uuid references public.spot_revisions(id) on delete restrict,
 report_id uuid references public.spot_reports(id) on delete restrict,
 actor_id uuid not null references public.profiles(id) on delete restrict,
 event text not null,
 note text check (length(note) <= 1000),
 created_at timestamptz not null default now()
);
create index spots_public_idx on public.spots(created_at desc,id desc) where not hidden and published_revision_id is not null;
create index spot_reports_queue_idx on public.spot_reports(status,created_at);
create index spot_audit_history_idx on public.spot_audit(spot_id,id desc);

alter table public.spots enable row level security;
alter table public.spot_revisions enable row level security;
alter table public.spot_media enable row level security;
alter table public.spot_favorites enable row level security;
alter table public.spot_reports enable row level security;
alter table public.spot_audit enable row level security;
revoke all on public.spots, public.spot_revisions, public.spot_media, public.spot_favorites, public.spot_reports, public.spot_audit from anon, authenticated;
grant select on public.spots, public.spot_revisions, public.spot_media, public.spot_favorites, public.spot_reports, public.spot_audit to authenticated;
create policy spot_private on public.spots for select to authenticated using (owner_id=auth.uid() or public.is_staff());
create policy revision_private on public.spot_revisions for select to authenticated using (exists(select 1 from public.spots s where s.id=spot_id));
create policy media_private on public.spot_media for select to authenticated using (exists(select 1 from public.spot_revisions r where r.id=revision_id));
create policy favorite_private on public.spot_favorites for select to authenticated using (user_id=auth.uid());
create policy report_staff on public.spot_reports for select to authenticated using (public.is_staff());
create policy audit_staff on public.spot_audit for select to authenticated using (public.is_staff());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('spot-media','spot-media',false,10485760,array['image/jpeg','image/png','image/webp']);
create policy spot_object_private on storage.objects for select to authenticated using (
 bucket_id='spot-media' and exists (
   select 1 from public.spot_revisions r where r.id::text=split_part(name,'/',1)
 )
);
create policy spot_object_upload on storage.objects for insert to authenticated with check (
 bucket_id='spot-media' and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
 and exists(select 1 from public.spot_revisions r join public.spots s on s.id=r.spot_id
   where r.id::text=split_part(name,'/',1) and s.owner_id=auth.uid() and r.status in ('draft','changes_requested'))
);

create function public.get_public_spots(
 target_slug text default null, target_city text default null, target_category text default null,
 search_text text default null, page_size integer default 24, page_offset integer default 0
) returns table (
 id uuid, slug text, title text, description text, category text, city text, region text,
 address text, latitude numeric, longitude numeric, author_username text,
 favorite_count bigint, viewer_favorited boolean, can_report boolean, media jsonb
) language sql stable security definer set search_path='' as $$
 select s.id,s.slug,r.title,r.description,r.category,r.city,r.region,r.address,r.latitude,r.longitude,p.username,
   (select count(*) from public.spot_favorites f where f.spot_id=s.id),
   exists(select 1 from public.spot_favorites f where f.spot_id=s.id and f.user_id=auth.uid()),
   auth.uid() is not null and s.owner_id<>auth.uid(),
   coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'altText',m.alt_text,'sortOrder',m.sort_order) order by m.sort_order)
     from public.spot_media m where m.revision_id=r.id),'[]'::jsonb)
 from public.spots s join public.spot_revisions r on r.id=s.published_revision_id
 join public.profiles p on p.id=s.owner_id
 where not s.hidden and r.status='approved'
   and (target_slug is null or s.slug=target_slug)
   and (target_city is null or lower(r.city)=lower(target_city))
   and (target_category is null or r.category=target_category)
   and (search_text is null or strpos(lower(r.title||' '||r.description||' '||r.city),lower(left(search_text,120)))>0)
 order by s.created_at desc,s.id desc
 limit greatest(1,least(coalesce(page_size,24),50)) offset greatest(0,least(coalesce(page_offset,0),10000))
$$;
revoke all on function public.get_public_spots(text,text,text,text,integer,integer) from public;
grant execute on function public.get_public_spots(text,text,text,text,integer,integer) to anon,authenticated;

-- Server-only lookup. The caller still needs to generate a short-lived signed URL.
create function public.get_public_spot_media_path(target_media_id uuid)
returns text language sql stable security definer set search_path='' as $$
 select m.storage_path from public.spot_media m join public.spots s on s.published_revision_id=m.revision_id
 join public.spot_revisions r on r.id=m.revision_id
 where m.id=target_media_id and not s.hidden and r.status='approved'
$$;
revoke all on function public.get_public_spot_media_path(uuid) from public,anon,authenticated;
grant execute on function public.get_public_spot_media_path(uuid) to service_role;

create function public.mutate_spot(operation text, target_spot_id uuid default null, payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 staff boolean := public.is_staff();
 s public.spots%rowtype;
 r public.spot_revisions%rowtype;
 report_key uuid;
 note text := nullif(btrim(payload->>'note'),'');
begin
 if actor is null then raise exception 'SPOT_AUTH_REQUIRED'; end if;
 if jsonb_typeof(payload) is distinct from 'object' then raise exception 'SPOT_INVALID_INPUT'; end if;
 if operation='create' then
   insert into public.spots(owner_id,slug) values(actor,payload->>'slug') returning * into s;
 else
   select * into s from public.spots where id=target_spot_id for update;
   if not found then
     if operation='favorite' and target_spot_id is not null and payload->'active'='false'::jsonb then
       return jsonb_build_object('spotId',target_spot_id,'viewerFavorited',false);
     end if;
     raise exception 'SPOT_NOT_FOUND';
   end if;
 end if;
 if s.owner_id<>actor and not staff and (s.hidden or s.published_revision_id is null) and operation<>'favorite' then
   raise exception 'SPOT_NOT_FOUND';
 end if;
 if operation in ('create','edit','attach_media','detach_media','submit') and s.owner_id<>actor then
   raise exception 'SPOT_FORBIDDEN';
 end if;
 if operation in ('claim','approve','request_changes','reject','hide','restore','resolve_report') and not staff then
   raise exception 'SPOT_FORBIDDEN';
 end if;
 select * into r from public.spot_revisions where spot_id=s.id
   and status in ('draft','submitted','in_review','changes_requested');
 if operation in ('create','edit') then
   if r.id is not null and r.status not in ('draft','changes_requested') then raise exception 'SPOT_INVALID_STATE'; end if;
   if r.id is null then
     insert into public.spot_revisions(spot_id,title,description,category,city,region,address,latitude,longitude)
     values(s.id,btrim(payload->>'title'),btrim(payload->>'description'),payload->>'category',btrim(payload->>'city'),
       btrim(payload->>'region'),nullif(btrim(payload->>'address'),''),(payload->>'latitude')::numeric,(payload->>'longitude')::numeric)
     returning * into r;
   else
     update public.spot_revisions set title=btrim(payload->>'title'),description=btrim(payload->>'description'),
       category=payload->>'category',city=btrim(payload->>'city'),region=btrim(payload->>'region'),
       address=nullif(btrim(payload->>'address'),''),latitude=(payload->>'latitude')::numeric,
       longitude=(payload->>'longitude')::numeric,updated_at=now() where id=r.id returning * into r;
   end if;
 elsif operation in ('attach_media','detach_media','submit') then
   if r.id is null or r.status not in ('draft','changes_requested') then raise exception 'SPOT_INVALID_STATE'; end if;
   if operation='submit' then
     update public.spot_revisions set status='submitted',reviewer_id=null,updated_at=now() where id=r.id returning * into r;
   elsif operation='attach_media' then
     if coalesce(payload->>'path','') !~ ('^'||r.id::text||'/[0-9a-f-]{36}\.(jpg|png|webp)$')
       or not exists(select 1 from storage.objects where bucket_id='spot-media' and name=payload->>'path') then
       raise exception 'SPOT_INVALID_MEDIA';
     end if;
     insert into public.spot_media(revision_id,storage_path,alt_text,sort_order)
     values(r.id,payload->>'path',btrim(payload->>'altText'),(payload->>'sortOrder')::integer);
   else
     delete from public.spot_media where revision_id=r.id and id=(payload->>'mediaId')::uuid;
     if not found then raise exception 'SPOT_NOT_FOUND'; end if;
   end if;
 elsif operation='claim' then
   if r.status is distinct from 'submitted' then raise exception 'SPOT_INVALID_STATE'; end if;
   update public.spot_revisions set status='in_review',reviewer_id=actor,updated_at=now() where id=r.id returning * into r;
 elsif operation in ('approve','request_changes','reject') then
   if r.status is distinct from 'in_review' or r.id is distinct from (payload->>'revisionId')::uuid then raise exception 'SPOT_INVALID_STATE'; end if;
   if r.reviewer_id<>actor and public.current_role()<>'admin' then raise exception 'SPOT_FORBIDDEN'; end if;
   if operation<>'approve' and note is null then raise exception 'SPOT_NOTE_REQUIRED'; end if;
   update public.spot_revisions set status=case operation when 'approve' then 'approved' when 'reject' then 'rejected' else 'changes_requested' end,
     updated_at=now() where id=r.id returning * into r;
   if operation='approve' then update public.spots set published_revision_id=r.id where id=s.id returning * into s; end if;
 elsif operation in ('hide','restore') then
   if s.published_revision_id is null or s.hidden=(operation='hide') then raise exception 'SPOT_INVALID_STATE'; end if;
   if note is null then raise exception 'SPOT_NOTE_REQUIRED'; end if;
   update public.spots set hidden=(operation='hide') where id=s.id returning * into s;
 elsif operation in ('favorite','report') then
   if operation='favorite' and payload->'active'='false'::jsonb then
     delete from public.spot_favorites where spot_id=s.id and user_id=actor;
     return jsonb_build_object('spotId',s.id,'viewerFavorited',false);
   end if;
   if s.hidden or s.published_revision_id is null then raise exception 'SPOT_NOT_FOUND'; end if;
   if operation='favorite' then
     if payload->'active' is distinct from 'true'::jsonb then raise exception 'SPOT_INVALID_INPUT'; end if;
     insert into public.spot_favorites values(s.id,actor) on conflict do nothing;
     return jsonb_build_object('spotId',s.id,'viewerFavorited',true);
   end if;
   if s.owner_id=actor then raise exception 'SPOT_FORBIDDEN'; end if;
   insert into public.spot_reports(spot_id,reporter_id,reason,details)
     values(s.id,actor,payload->>'reason',nullif(btrim(payload->>'details'),'')) returning id into report_key;
   return jsonb_build_object('spotId',s.id,'reportId',report_key,'status','pending');
 elsif operation='resolve_report' then
   if note is null then raise exception 'SPOT_NOTE_REQUIRED'; end if;
   if coalesce(payload->>'resolution','') not in ('dismissed','actioned') then raise exception 'SPOT_INVALID_INPUT'; end if;
   update public.spot_reports set status=payload->>'resolution'
    where id=(payload->>'reportId')::uuid and spot_id=s.id and status='pending' returning id into report_key;
   if not found then raise exception 'SPOT_INVALID_STATE'; end if;
 else
   raise exception 'SPOT_INVALID_INPUT';
 end if;
 insert into public.spot_audit(spot_id,revision_id,report_id,actor_id,event,note)
 values(s.id,case when operation in ('hide','restore') then s.published_revision_id else r.id end,report_key,actor,operation,note);
 return jsonb_build_object('spotId',s.id,'revisionId',r.id,'revisionStatus',r.status,'hidden',s.hidden,
   'publishedRevisionId',s.published_revision_id,'reportId',report_key);
exception
 when unique_violation then raise exception 'SPOT_CONFLICT';
 when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then
   raise exception 'SPOT_INVALID_INPUT';
end
$$;
revoke all on function public.mutate_spot(text,uuid,jsonb) from public,anon;
grant execute on function public.mutate_spot(text,uuid,jsonb) to authenticated;
