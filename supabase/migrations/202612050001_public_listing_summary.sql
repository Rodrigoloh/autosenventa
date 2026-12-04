create schema listing_summary_private;
revoke all on schema listing_summary_private from public, anon, authenticated;

create index listing_status_history_latest_publication
  on public.listing_status_history (listing_id, created_at desc)
  where to_status='published' and from_status is distinct from to_status;

create table listing_summary_private.owner_edits (
  listing_id uuid primary key references public.listings(id) on delete cascade,
  edited_at timestamptz not null
);
alter table listing_summary_private.owner_edits enable row level security;

create function listing_summary_private.last_publication(listing uuid, legacy_published_at timestamptz)
returns timestamptz language sql stable set search_path='' as $$
  select coalesce((
    select created_at from public.listing_status_history
    where listing_id=listing and to_status='published' and from_status is distinct from to_status
    order by created_at desc limit 1
  ),legacy_published_at)
$$;

create function listing_summary_private.mark_owner_edit(listing uuid, actor uuid)
returns void language sql security definer set search_path='' as $$
  insert into listing_summary_private.owner_edits(listing_id,edited_at)
  select id,statement_timestamp() from public.listings
  where id=listing and owner_id=actor and deletion_started_at is null
    and listing_summary_private.last_publication(id,published_at) is not null
  on conflict(listing_id) do update set edited_at=greatest(owner_edits.edited_at,excluded.edited_at)
$$;

create function listing_summary_private.log_listing_edit()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if row(new.category_id,new.brand_id,new.model_id,new.year,new.variant,new.price_mxn,new.mileage_km,
      new.city,new.state_region,new.exterior_color,new.interior_color,new.body_style,new.transmission,
      new.drivetrain,new.fuel_type,new.engine,new.owner_description,new.ownership_history,new.maintenance_history,
      new.modifications,new.known_issues,new.sale_reason)
     is distinct from
     row(old.category_id,old.brand_id,old.model_id,old.year,old.variant,old.price_mxn,old.mileage_km,
      old.city,old.state_region,old.exterior_color,old.interior_color,old.body_style,old.transmission,
      old.drivetrain,old.fuel_type,old.engine,old.owner_description,old.ownership_history,old.maintenance_history,
      old.modifications,old.known_issues,old.sale_reason) then
    perform listing_summary_private.mark_owner_edit(new.id,auth.uid());
  end if;
  return new;
end $$;
create trigger log_listing_owner_edit after update on public.listings
for each row when (new.owner_id=auth.uid()) execute function listing_summary_private.log_listing_edit();

create function listing_summary_private.log_listing_section_edit()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  target uuid := case when tg_op='DELETE' then old.listing_id else new.listing_id end;
  actor uuid := auth.uid();
begin
  if actor is null then return null; end if;
  if tg_op='UPDATE' and
    to_jsonb(old)-array['updated_at','deletion_started_at'] =
    to_jsonb(new)-array['updated_at','deletion_started_at'] then return null; end if;
  perform listing_summary_private.mark_owner_edit(target,actor);
  return null;
end $$;

do $$
declare section text;
begin
  foreach section in array array['listing_ownership_details','listing_documentation','listing_equipment',
    'listing_modifications','listing_flaws','listing_service_records','listing_included_items','listing_videos','listing_media']
  loop
    execute format('create trigger log_listing_section_owner_edit after insert or update or delete on public.%I
      for each row execute function listing_summary_private.log_listing_section_edit()',section);
  end loop;
end $$;

create function public.get_public_listing_dates(target_ids uuid[] default null)
returns table(listing_id uuid,published_at timestamptz,updated_at timestamptz)
language sql stable security definer set search_path='' as $$
  select l.id,listing_summary_private.last_publication(l.id,l.published_at),e.edited_at
  from public.listings l left join listing_summary_private.owner_edits e on e.listing_id=l.id
  where l.status='published' and l.deletion_started_at is null
    and (target_ids is null or l.id=any(target_ids))
  order by 2 desc nulls last,l.id desc
  limit case when target_ids is null then 240 end
$$;
revoke all on function public.get_public_listing_dates(uuid[]) from public,anon,authenticated;
grant execute on function public.get_public_listing_dates(uuid[]) to service_role;

create function listing_summary_private.transmission_bucket(value text)
returns text language sql immutable set search_path='' as $$
  select case
    when nullif(lower(btrim(value)),'') is null then null
    when lower(btrim(value)) in ('manual','estándar','estandar','standard') then 'manual'
    when lower(btrim(value)) in ('automática','automatica','automatic','automatizada','cvt','dct') then 'automatica'
    else 'otra'
  end
$$;

-- Preserve the existing BR-17 row shape and the predicates installed by preceding migrations.
alter function public.marketplace_rows(jsonb) set schema listing_summary_private;
create function public.marketplace_rows(filters jsonb)
returns table(
  listing_id uuid, model_name text, brand_name text, style_name text,
  price numeric, model_year smallint, mileage integer, published_at timestamptz,
  matches_brand boolean, matches_style boolean, matches_budget boolean, matches_era boolean
)
language sql stable set search_path='' as $$
  select base.listing_id,base.model_name,base.brand_name,base.style_name,
    base.price,base.model_year,base.mileage,listing_summary_private.last_publication(l.id,l.published_at),
    base.matches_brand,base.matches_style,base.matches_budget,base.matches_era
  from listing_summary_private.marketplace_rows(filters) base
  join public.listings l on l.id=base.listing_id
  where coalesce(filters->>'transmission','')='' or
    listing_summary_private.transmission_bucket(l.transmission)=filters->>'transmission'
$$;
revoke all on function public.marketplace_rows(jsonb) from public,anon,authenticated;

create trigger marketplace_transmission_facets_changed after update of transmission on public.listings
for each statement execute function public.bump_marketplace_facet_revision();

revoke all on all functions in schema listing_summary_private from public,anon,authenticated;

-- Retain the existing public detail columns and grants while extending the projection.
drop function public.get_public_listing(uuid);
create function public.get_public_listing(target_listing_id uuid)
returns table(
  id uuid, title text, year smallint, variant text, price_mxn numeric,
  mileage_km integer, city text, state_region text,
  exterior_color text, interior_color text, body_style text,
  transmission text, drivetrain text, fuel_type text, engine text,
  owner_description text, ownership_history text, maintenance_history text,
  modifications text, known_issues text, sale_reason text,
  brand_name text, model_name text, owner_username text,
  owner_display_name text, published_at timestamptz, "contactAvailable" boolean, updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.title, l.year, l.variant, l.price_mxn,
    l.mileage_km, l.city, l.state_region,
    l.exterior_color, l.interior_color, l.body_style,
    l.transmission, l.drivetrain, l.fuel_type, l.engine,
    l.owner_description, l.ownership_history, l.maintenance_history,
    l.modifications, l.known_issues, l.sale_reason,
    b.name, m.name, p.username, p.display_name, listing_summary_private.last_publication(l.id,l.published_at), coalesce(contact.enabled, false), edit.edited_at
  from public.listings l
  join public.profiles p on p.id = l.owner_id
  left join public.brands b on b.id = l.brand_id
  left join public.models m on m.id = l.model_id
  left join listing_summary_private.owner_edits edit on edit.listing_id=l.id
  left join public.listing_contact_settings contact on contact.listing_id = l.id
  where l.id = target_listing_id and l.status = 'published' and l.deletion_started_at is null
$$;
revoke all on function public.get_public_listing(uuid) from public;
grant execute on function public.get_public_listing(uuid) to anon,authenticated,service_role;

create or replace function public.get_marketplace_facets(filters jsonb, budgets jsonb, eras jsonb, styles text[])
returns jsonb language sql stable security definer set search_path = '' as $$
  with matches as materialized (select * from public.marketplace_rows(filters)),
  style_counts as (
    select labels.label as key, labels.label, count(m.listing_id) as count, labels.position
    from unnest(styles) with ordinality as labels(label, position)
    left join matches m on lower(m.style_name) = lower(labels.label)
      and m.matches_brand and m.matches_budget and m.matches_era
    group by labels.label, labels.position
  ), budget_counts as (
    select r.bucket->>'key' as key, r.bucket->>'label' as label, count(m.listing_id) as count, r.position
    from jsonb_array_elements(budgets) with ordinality as r(bucket, position)
    left join matches m on m.matches_brand and m.matches_style and m.matches_era
      and public.marketplace_in_range(m.price, r.bucket)
    group by r.bucket, r.position
  ), era_counts as (
    select r.bucket->>'key' as key, r.bucket->>'label' as label, count(m.listing_id) as count, r.position
    from jsonb_array_elements(eras) with ordinality as r(bucket, position)
    left join matches m on m.matches_brand and m.matches_style and m.matches_budget
      and public.marketplace_in_range(m.model_year, r.bucket)
    group by r.bucket, r.position
  ), brand_counts as (
    select brand_name as key, brand_name as label,
      count(*) filter (where matches_style and matches_budget and matches_era) as count
    from matches where brand_name is not null group by brand_name
  ), transmission_matches as (
    select listing_summary_private.transmission_bucket(l.transmission) as bucket
    from public.marketplace_rows(filters - 'transmission') m
    join public.listings l on l.id=m.listing_id
    where matches_brand and matches_style and matches_budget and matches_era
  ), transmission_counts as (
    select choice.key,choice.label,count(m.bucket) as count,choice.position
    from (values ('manual','Manual',1),('automatica','Automática',2),('otra','Otra',3)) choice(key,label,position)
    left join transmission_matches m on m.bucket=choice.key
    group by choice.key,choice.label,choice.position
  )
  select jsonb_build_object(
    'transmission', (select jsonb_agg(to_jsonb(t)-'position' order by position) from transmission_counts t),
    'style', coalesce((select jsonb_agg(to_jsonb(s) - 'position' order by position) from style_counts s), '[]'::jsonb),
    'budget', coalesce((select jsonb_agg(to_jsonb(b) - 'position' order by position) from budget_counts b), '[]'::jsonb),
    'era', coalesce((select jsonb_agg(to_jsonb(e) - 'position' order by position) from era_counts e), '[]'::jsonb),
    'brand', coalesce((select jsonb_agg(to_jsonb(b) order by label) from brand_counts b), '[]'::jsonb)
  )
$$;

create or replace function public.finalize_listing_photo_variants(
 target_reservation_id uuid, target_requester_id uuid, verified_mime_type text, verified_size_bytes bigint,
 verified_width integer, verified_height integer, manifest jsonb
) returns uuid language plpgsql security definer set search_path='' as $$
declare
 reservation public.listing_photo_uploads%rowtype;
 slot text;
 asset jsonb;
 result_id uuid;
 gallery jsonb := manifest->'gallery';
begin
 select * into reservation from public.listing_photo_uploads where id=target_reservation_id for update;
 if not found or reservation.requested_by<>target_requester_id then raise exception 'Photo reservation unavailable'; end if;
 if jsonb_typeof(manifest) is distinct from 'object' or (select count(*) from jsonb_object_keys(manifest))<>4 then
   raise exception 'Invalid media variants';
 end if;
 foreach slot in array array['gallery','detail','card','thumbnail'] loop
   asset := manifest->slot;
   if coalesce(asset->>'path','') !~ ('^'||reservation.listing_id::text||'/[0-9a-f-]{36}\.webp$')
     or (asset->>'path')=reservation.storage_path
     or coalesce((asset->>'width')::integer,0) not between 1 and 2400
     or coalesce((asset->>'height')::integer,0) not between 1 and 2400
     or coalesce((asset->>'bytes')::integer,0)<1
     or not exists(select 1 from storage.objects where bucket_id='listing-media' and name=asset->>'path')
   then raise exception 'Invalid media variant'; end if;
 end loop;
 if (select count(distinct value->>'path') from jsonb_each(manifest))<>4 then raise exception 'Duplicate media variants'; end if;
 select f.media_id into result_id from public.finalize_listing_photo_upload(
   target_reservation_id,target_requester_id,verified_mime_type,verified_size_bytes,verified_width,verified_height
 ) f;
 update public.listing_media set storage_path=gallery->>'path', mime_type='image/webp',
   file_size_bytes=(gallery->>'bytes')::integer, width=(gallery->>'width')::integer,
   height=(gallery->>'height')::integer, variants=manifest where id=result_id;
 insert into public.listing_photo_source_cleanup(storage_path) values(reservation.storage_path) on conflict do nothing;
 perform listing_summary_private.mark_owner_edit(reservation.listing_id,target_requester_id);
 return result_id;
end
$$;

create or replace function public.finalize_listing_photo_deletion(target_media_id uuid,target_requester_id uuid)
returns table(deleted_listing_id uuid,deleted_storage_path text)
language plpgsql security definer set search_path = '' as $$
declare target_media public.listing_media; current_listing public.listings; remaining_count integer;
begin
  select * into target_media from public.listing_media where id=target_media_id;
  if target_media.id is null then raise exception 'Photo not available'; end if;
  select * into current_listing from public.listings where id=target_media.listing_id for update;
  if current_listing.id is null or current_listing.owner_id<>target_requester_id then raise exception 'Photo not available'; end if;
  if current_listing.status not in ('draft','changes_requested') then raise exception 'Listing is not an editable draft'; end if;
  if current_listing.deletion_started_at is not null then raise exception 'Draft deletion in progress'; end if;
  perform 1 from public.listing_media where listing_id=current_listing.id for update;
  select * into target_media from public.listing_media where id=target_media_id and listing_id=current_listing.id;
  if target_media.id is null or target_media.deletion_started_at is null then raise exception 'Photo deletion was not started'; end if;
  if exists(select 1 from storage.objects where bucket_id='listing-media' and name=target_media.storage_path) then raise exception 'Photo storage object still exists'; end if;
  delete from public.listing_media where id=target_media.id;
  set constraints public.listing_media_listing_sort_unique deferred;
  with ranked as (select id,row_number() over(order by sort_order,created_at,id)-1 new_order from public.listing_media where listing_id=current_listing.id)
  update public.listing_media media set sort_order=ranked.new_order,updated_at=now() from ranked where media.id=ranked.id;
  select count(*) into remaining_count from public.listing_media where listing_id=current_listing.id;
  if remaining_count>0 and not exists(select 1 from public.listing_media where listing_id=current_listing.id and is_cover) then
    update public.listing_media set is_cover=true,updated_at=now() where id=(select id from public.listing_media where listing_id=current_listing.id order by sort_order,id limit 1);
  end if;
  perform listing_summary_private.mark_owner_edit(current_listing.id,target_requester_id);
  return query select current_listing.id,target_media.storage_path;
end;
$$;
