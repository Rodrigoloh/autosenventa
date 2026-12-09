begin;
create or replace function listing_quality_private.completeness(target uuid) returns jsonb language sql stable security definer set search_path='' as $$
 with facts as (
 select l.*,listing_quality_private.taxonomy_readiness(l) taxonomy,
  (select count(*) from public.listing_flaws f where f.listing_id=l.id) flaw_count,
  (select count(*) from public.listing_modifications m where m.listing_id=l.id) mod_count,
  d.document_type,d.legal_origin,d.registration_region,d.taxes_current,d.emissions_status,d.registration_card,d.insurance_current,
  (select count(distinct (s.service_date,lower(trim(s.description)))) from public.listing_service_records s where s.listing_id=l.id and s.service_date<=current_date) services,
  exists(select 1 from public.listing_service_records s where s.listing_id=l.id and s.document_available and s.service_date<=current_date) receipts,
  (select count(distinct storage_path) from public.listing_media m where m.listing_id=l.id and m.deletion_started_at is null and exists(select 1 from storage.objects o where o.bucket_id='listing-media' and o.name=m.storage_path)) photos,
  exists(select 1 from public.listing_videos v where v.listing_id=l.id and v.status='ready' and v.storage_path is not null) video,
  ((l.has_known_issues=false and not exists(select 1 from public.listing_flaws f where f.listing_id=l.id)) or
   (l.has_known_issues=true and exists(select 1 from public.listing_flaws f where f.listing_id=l.id) and not exists(select 1 from public.listing_flaws f where f.listing_id=l.id and nullif(trim(f.description),'') is null))) defects,
  ((l.has_modifications=false and not exists(select 1 from public.listing_modifications m where m.listing_id=l.id)) or
   (l.has_modifications=true and exists(select 1 from public.listing_modifications m where m.listing_id=l.id) and not exists(select 1 from public.listing_modifications m where m.listing_id=l.id and nullif(trim(m.description),'') is null))) mods
 from public.listings l left join public.listing_documentation d on d.listing_id=l.id where l.id=target
 ), criteria as (
 select c.*,(case c.key when 'photos' then 8 when 'extraShots' then 2 when 'serviceReceipts' then (s.weights->>'serviceReceipts')::int+(s.weights->>'video')::int else (s.weights->>c.key)::integer end) points from facts f cross join listing_quality_private.settings s cross join lateral (values
 ('datedServices','Servicios con fecha',case when f.services>=2 then 1.0 when f.services=1 then 2.0/3 else 0 end,'Añade servicios distintos con fecha y descripción.'),
 ('serviceReceipts','Comprobantes de servicio',case when f.receipts then 1 else 0 end,'Indica si conservas un comprobante de servicio.'),
 ('legalStatus','Situación legal',((f.document_type is not null)::int+(f.legal_origin is not null)::int+(f.registration_region is not null)::int+coalesce((f.taxes_current<>'unknown')::int,0)+coalesce((f.emissions_status<>'unknown')::int,0))/5.0,'Completa factura, origen, entidad, tenencias y verificación.'),
 ('documents','Documentación declarada',(coalesce((f.registration_card<>'unknown')::int,0)+coalesce((f.insurance_current<>'unknown')::int,0))/2.0,'Declara tarjeta de circulación y seguro; no es una certificación.'),
 ('engine','Motor',case when nullif(trim(f.engine),'') is not null then 1 else 0 end,'Describe el motor sin inferir especificaciones.'),
 ('drivetrain','Tracción',case when f.drivetrain in ('Delantera','Trasera','Integral','4x4','Otra') then 1 else 0 end,'Indica la tracción.'),
 ('colors','Colores',(case when nullif(trim(f.exterior_color),'') is not null then 0.6 else 0 end)+(case when nullif(trim(f.interior_color),'') is not null then 0.4 else 0 end),'Indica colores exterior e interior.'),
 ('photos','Tomas clave',case when (select key_complete from listing_quality_private.photo_coverage(f.id)) then 1 else 0 end,'Etiqueta frente34, trasera34, un lateral, asientos_del, tablero y motor.'),
 ('extraShots','Tomas recomendadas',case when (select key_complete and recommended_count>=4 from listing_quality_private.photo_coverage(f.id)) then 1 else 0 end,'Agrega cuatro tomas recomendadas distintas.'),
 ('video','Video',case when f.video then 1 else 0 end,'Sube un video para sumar puntos extra.'),
 ('defects','Detalle de problemas',case when f.defects then 1 else 0 end,'Responde no o describe cada problema conocido.'),
 ('modifications','Detalle de modificaciones',case when f.mods then 1 else 0 end,'Responde no o describe cada modificación.')
 ) c(key,label,fraction,hint)
 ), minimums as (
 select c.key,c.label,c.points,case when c.satisfied then c.points else 0 end earned,c.hint from facts f cross join lateral (values
 ('brand','Marca',3,f.taxonomy[1],'Completa marca.'),
 ('model','Modelo',3,f.taxonomy[2],'Completa modelo.'),
 ('year','Año',3,f.year is not null,'Completa año.'),
 ('mileage','Kilometraje',3,f.mileage_km is not null,'Completa kilometraje.'),
 ('price','Precio',3,f.price_mxn>0,'Completa precio.'),
 ('location','Ubicación',3,nullif(trim(f.city),'') is not null and nullif(trim(f.state_region),'') is not null,'Completa ubicación.'),
 ('transmission','Transmisión',3,f.transmission in ('Manual','Automática','Automatizada','CVT','Otra'),'Completa transmisión.'),
 ('minimumPhotos','Seis fotos',7,f.photos>=6,'Completa seis fotos.'),
 ('story','Historia',6,length(trim(coalesce(f.owner_description,'')))>=120,'Completa historia.'),
 ('knownIssuesAnswer','Problemas conocidos',3,(f.has_known_issues and f.flaw_count>0) or (not f.has_known_issues and f.flaw_count=0),'Completa problemas conocidos.'),
 ('modificationsAnswer','Modificaciones',3,(f.has_modifications and f.mod_count>0) or (not f.has_modifications and f.mod_count=0),'Completa modificaciones.')
 ) c(key,label,points,satisfied,hint)
 ), earned as (select key,label,points,hint,(case when key='datedServices' and fraction>0 and fraction<1 then floor(points*2.0/3) else floor(points*fraction) end)::integer earned from criteria union all select key,label,points,hint,earned from minimums)
 select jsonb_build_object('score',least(100,coalesce(sum(earned),0)),'breakdown',coalesce(jsonb_agg(jsonb_build_object('key',key,'label',label,'points',points,'earned',earned,'hint',case when earned<points then hint end) order by key),'[]'::jsonb)) from earned
$$;
create or replace function public.save_listing_rich(target_listing_id uuid, payload jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare t text; columns_sql text; row_data jsonb; record_id uuid; kept uuid[];
begin
  perform 1 from public.listings where id=target_listing_id and owner_id=auth.uid()
    and status in ('draft','changes_requested') and deletion_started_at is null for update;
  if not found then raise exception 'Listing not editable'; end if;
  if payload is null or jsonb_typeof(payload) is distinct from 'object' then raise exception 'Invalid rich payload'; end if;
  if payload ? 'listing_videos' and (
    jsonb_typeof(payload->'listing_videos') is distinct from 'array' or exists(
      select 1 from jsonb_array_elements(payload->'listing_videos') x
      where not exists(select 1 from public.listing_videos v where v.listing_id=target_listing_id
        and v.external_url=x->>'external_url')
    )
  ) then raise exception 'External video links are read-only'; end if;
  foreach t in array array['listing_ownership_details','listing_documentation','listing_equipment','listing_modifications','listing_flaws','listing_service_records','listing_included_items'] loop
    if not payload ? t then raise exception 'Missing rich section: %',t; end if;
    if jsonb_typeof(payload->t) is distinct from 'array' or jsonb_array_length(payload->t)>100 then raise exception 'Invalid rich section'; end if;
    if t='listing_equipment' and (jsonb_array_length(payload->t)>40 or exists(select 1 from jsonb_array_elements(payload->t) x where nullif(trim(x->>'name'),'') is null or char_length(trim(x->>'name'))>60)) then raise exception 'Invalid equipment'; end if;
    if t in ('listing_flaws','listing_modifications') then
      kept:=array[]::uuid[];
      for row_data in select value from jsonb_array_elements(payload->t) loop
        record_id:=coalesce((row_data->>'id')::uuid,gen_random_uuid());
        if record_id=any(kept) then raise exception 'Duplicate detail id'; end if;
        if t='listing_flaws' then
          if exists(select 1 from public.listing_flaws where id=record_id and listing_id<>target_listing_id) then raise exception 'Invalid detail id'; end if;
          insert into public.listing_flaws(id,listing_id,category,title,description,photo_id,sort_order)
          select record_id,target_listing_id,x.category,x.title,x.description,x.photo_id,coalesce(x.sort_order,0) from jsonb_populate_record(null::public.listing_flaws,row_data) x
          on conflict(id) do update set category=excluded.category,title=excluded.title,description=excluded.description,sort_order=excluded.sort_order;
        else
          if exists(select 1 from public.listing_modifications where id=record_id and listing_id<>target_listing_id) then raise exception 'Invalid detail id'; end if;
          insert into public.listing_modifications(id,listing_id,category,name,description,sort_order)
          select record_id,target_listing_id,x.category,x.name,x.description,coalesce(x.sort_order,0) from jsonb_populate_record(null::public.listing_modifications,row_data) x
          on conflict(id) do update set category=excluded.category,name=excluded.name,description=excluded.description,sort_order=excluded.sort_order;
        end if;
        if row_data ? 'photo_ids' then
          if jsonb_typeof(row_data->'photo_ids') is distinct from 'array' then raise exception 'Invalid detail photos'; end if;
          perform public.set_listing_detail_photos(target_listing_id,case when t='listing_flaws' then 'flaw' else 'modification' end,record_id,
            array(select value::uuid from jsonb_array_elements_text(row_data->'photo_ids')));
        elsif t='listing_flaws' and row_data ? 'photo_id' then
          perform public.set_listing_detail_photos(target_listing_id,'flaw',record_id,case when row_data->>'photo_id' is null then array[]::uuid[] else array[(row_data->>'photo_id')::uuid] end);
        end if;
        kept:=array_append(kept,record_id);
      end loop;
      execute format('delete from public.%I where listing_id=$1 and not id=any($2)',t) using target_listing_id,kept;
      continue;
    end if;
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
  update public.listings set
    ownership_history=case when payload ? 'ownership_history' then nullif(trim(payload->>'ownership_history'),'') else ownership_history end,
    sale_reason=case when payload ? 'sale_reason' then nullif(trim(payload->>'sale_reason'),'') else sale_reason end,
    usage_history=case when payload ? 'usage_history' then nullif(trim(payload->>'usage_history'),'') else usage_history end,
    insurance_coverage=case
    when not exists(select 1 from public.listing_documentation where listing_id=target_listing_id and insurance_current='yes') then null
    when payload ? 'insurance_coverage' then nullif(payload->>'insurance_coverage','')
    else insurance_coverage end where id=target_listing_id;
end $$;
commit;
