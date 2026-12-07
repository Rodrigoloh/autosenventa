begin;
-- Normalize legacy entries once, retaining their IDs, category and order.
update public.listing_equipment set name=left(trim(name),60) where char_length(trim(name))>60;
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
    if t='listing_equipment' and (jsonb_array_length(payload->t)>40 or exists(select 1 from jsonb_array_elements(payload->t) x where nullif(trim(x->>'name'),'') is null or char_length(trim(x->>'name'))>60)) then raise exception 'Invalid equipment'; end if;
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
  update public.listings set insurance_coverage=case
    when not exists(select 1 from public.listing_documentation where listing_id=target_listing_id and insurance_current='yes') then null
    when payload ? 'insurance_coverage' then nullif(payload->>'insurance_coverage','')
    else insurance_coverage end where id=target_listing_id;
end $$;
commit;
