begin;
set local lock_timeout = '5s';
create or replace function public.evaluate_listing_submission_readiness(
  target_listing_id uuid,
  attest_owner_authorized boolean,
  attest_information_truthful boolean,
  attest_modifications_and_issues_disclosed boolean,
  attest_legal_documentation boolean,
  target_attestation_version text
) returns text[]
language plpgsql security definer set search_path = '' as $$
declare current_listing public.listings; codes text[] := array[]::text[]; photo_count integer; taxonomy boolean[];
begin
  select * into current_listing from public.listings where id=target_listing_id;
  if current_listing.id is null then return array['listing_not_found']; end if;
  if not exists (select 1 from public.profiles where id=current_listing.owner_id and username is not null) then
    codes := array_append(codes, 'missing_public_username');
  end if;
  taxonomy := listing_quality_private.taxonomy_readiness(current_listing);
  if not taxonomy[1] then codes:=array_append(codes,'missing_brand'); end if;
  if not taxonomy[2] then codes:=array_append(codes,'missing_model'); end if;
  if current_listing.year is null then codes:=array_append(codes,'missing_year'); end if;
  if current_listing.mileage_km is null then codes:=array_append(codes,'missing_mileage'); end if;
  if current_listing.transmission is null or current_listing.transmission not in ('Manual','Automática','Automatizada','CVT','Otra') then codes:=array_append(codes,'missing_transmission'); end if;
  if current_listing.price_mxn is null or current_listing.price_mxn <= 0 then codes := array_append(codes,'invalid_price'); end if;
  if nullif(trim(current_listing.city),'') is null or nullif(trim(current_listing.state_region),'') is null then codes := array_append(codes,'missing_location'); end if;
  if length(trim(coalesce(current_listing.owner_description,''))) < 120 then codes := array_append(codes,'description_too_short'); end if;
  if current_listing.has_known_issues is null or (current_listing.has_known_issues and not exists(select 1 from public.listing_flaws where listing_id=target_listing_id)) or (not current_listing.has_known_issues and exists(select 1 from public.listing_flaws where listing_id=target_listing_id)) then codes:=array_append(codes,'missing_known_issues_statement'); end if;
  if current_listing.has_modifications is null or (current_listing.has_modifications and not exists(select 1 from public.listing_modifications where listing_id=target_listing_id)) or (not current_listing.has_modifications and exists(select 1 from public.listing_modifications where listing_id=target_listing_id)) then codes:=array_append(codes,'missing_modifications_statement'); end if;
  if current_listing.deletion_started_at is not null then codes := array_append(codes,'deletion_in_progress'); end if;
  select count(*) into photo_count from public.listing_media where listing_id=target_listing_id;
  if photo_count < 6 then codes := array_append(codes,'insufficient_photos'); end if;
  if (select count(*) from public.listing_media where listing_id=target_listing_id and is_cover) <> 1 then codes := array_append(codes,'missing_cover'); end if;
  if photo_count > 0 and exists(select 1 from (
    select sort_order,row_number() over(order by sort_order,created_at,id)-1 expected
    from public.listing_media where listing_id=target_listing_id
  ) ordered where sort_order<>expected) then codes := array_append(codes,'invalid_photo_order'); end if;
  if exists(select 1 from public.listing_media where listing_id=target_listing_id and deletion_started_at is not null)
    or exists(select 1 from public.listing_photo_uploads where listing_id=target_listing_id) then codes := array_append(codes,'photo_operation_pending'); end if;
  if exists(select 1 from public.listing_media media where media.listing_id=target_listing_id and not exists(
    select 1 from storage.objects objects where objects.bucket_id='listing-media' and objects.name=media.storage_path
  )) then codes := array_append(codes,'missing_storage_object'); end if;
  if not coalesce(attest_owner_authorized,false) or not coalesce(attest_information_truthful,false)
    or not coalesce(attest_modifications_and_issues_disclosed,false) or not coalesce(attest_legal_documentation,false)
    or coalesce(target_attestation_version,'') <> '2026-07-20-v1' then codes := array_append(codes,'missing_attestations'); end if;
  return codes;
end;
$$;
revoke all on function public.evaluate_listing_submission_readiness(uuid,boolean,boolean,boolean,boolean,text) from public, anon, authenticated;


create or replace function public.save_listing_rich(target_listing_id uuid, payload jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare t text; columns_sql text; row_data jsonb; record_id uuid; kept uuid[];
begin
  perform 1 from public.listings where id=target_listing_id and owner_id=auth.uid()
    and status in ('draft','changes_requested') and deletion_started_at is null for update;
  if not found then raise exception 'Listing not editable'; end if;
  if payload is null or jsonb_typeof(payload) is distinct from 'object' then raise exception 'Invalid rich payload'; end if;
  foreach t in array array['listing_ownership_details','listing_documentation','listing_equipment','listing_modifications','listing_flaws','listing_service_records','listing_included_items','listing_videos'] loop
    if not payload ? t then raise exception 'Missing rich section: %',t; end if;
    if jsonb_typeof(payload->t) is distinct from 'array' or jsonb_array_length(payload->t)>100 then raise exception 'Invalid rich section'; end if;
    if t='listing_service_records' then
      kept:=array[]::uuid[];
      for row_data in select value from jsonb_array_elements(payload->t) loop
        record_id:=coalesce((row_data->>'id')::uuid,gen_random_uuid());
        if record_id=any(kept) or exists(select 1 from public.listing_service_records where id=record_id and listing_id<>target_listing_id) then raise exception 'Invalid service id'; end if;
        insert into public.listing_service_records(id,listing_id,service_date,mileage_km,description,document_available,sort_order)
        values(record_id,target_listing_id,(row_data->>'service_date')::date,(row_data->>'mileage_km')::integer,row_data->>'description',coalesce((row_data->>'document_available')::boolean,false),coalesce((row_data->>'sort_order')::integer,0))
        on conflict(id) do update set service_date=excluded.service_date,mileage_km=excluded.mileage_km,description=excluded.description,document_available=excluded.document_available,sort_order=excluded.sort_order
        where listing_service_records.listing_id=excluded.listing_id;
        if not found then raise exception 'Invalid service id'; end if;
        kept:=array_append(kept,record_id);
      end loop;
      delete from public.listing_service_records where listing_id=target_listing_id and not id=any(kept);
      continue;
    end if;
    execute format('delete from public.%I where listing_id=$1',t) using target_listing_id;
    for row_data in select value from jsonb_array_elements(payload->t) loop
      -- Closed column lists: callers cannot set ids, timestamps, paths or status.
      columns_sql := case t
        when 'listing_ownership_details' then 'owned_since_month,owned_since_year,known_owner_count,ownership_notes,originality_status,vin'
        when 'listing_documentation' then 'document_type,taxes_current,registration_card,emissions_status,insurance_current,keys_count,owners_manual,service_history_level,legal_origin,registration_region'
        when 'listing_equipment' then 'name,category,sort_order'
        when 'listing_modifications' then 'category,name,description,sort_order'
        when 'listing_flaws' then 'category,title,description,photo_id,sort_order'
        when 'listing_service_records' then 'service_date,mileage_km,description,document_available,sort_order'
        when 'listing_included_items' then 'name,description,sort_order'
        when 'listing_videos' then 'type,external_url,duration_seconds,sort_order' end;
      execute format('insert into public.%1$I (listing_id,%2$s) select $1,%2$s from jsonb_populate_record(null::public.%1$I,$2)',t,columns_sql)
        using target_listing_id,row_data;
    end loop;
  end loop;
  if payload ? 'has_known_issues' or payload ? 'has_modifications' then
    update public.listings set has_known_issues=case when payload ? 'has_known_issues' then (payload->>'has_known_issues')::boolean else has_known_issues end,
    has_modifications=case when payload ? 'has_modifications' then (payload->>'has_modifications')::boolean else has_modifications end where id=target_listing_id;
    if exists(select 1 from public.listings l where l.id=target_listing_id and
      ((l.has_known_issues=false and exists(select 1 from public.listing_flaws where listing_id=l.id)) or
       (l.has_modifications=false and exists(select 1 from public.listing_modifications where listing_id=l.id)))) then raise exception 'Contradictory declaration'; end if;
  end if;
end $$;
revoke all on function public.save_listing_rich(uuid,jsonb) from public,anon;
grant execute on function public.save_listing_rich(uuid,jsonb) to authenticated;
commit;
