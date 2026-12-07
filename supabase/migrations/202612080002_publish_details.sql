begin;
set local lock_timeout='5s';
alter table public.listings add column seat_material text check(seat_material in ('tela','piel','vinipiel','alcantara','piel_alcantara','otro')),
 add column insurance_coverage text check(insurance_coverage in ('amplia','limitada','rc','clasico','plataforma'));
grant select(seat_material,insurance_coverage) on public.listings to anon,authenticated;
-- Ownership already lives in listing_ownership_details. Preserve legacy 4+.
alter table public.listing_ownership_details drop constraint listing_ownership_details_known_owner_count_check,
 add constraint listing_ownership_details_known_owner_count_check check(known_owner_count in ('1','2','3','4','4+','unknown','nose'));
create function listing_quality_private.check_insurance() returns trigger language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 if tg_table_name='listings' then target:=new.id; elsif tg_op='DELETE' then target:=old.listing_id; else target:=new.listing_id; end if;
 perform 1 from public.listings where id=target for update;
 if exists(select 1 from public.listings l where l.id=target and l.insurance_coverage is not null and not exists(select 1 from public.listing_documentation d where d.listing_id=l.id and d.insurance_current='yes')) then raise exception 'Insurance coverage requires current insurance'; end if;
 return null;
end $$;
create constraint trigger coverage_listing after insert or update on public.listings deferrable initially deferred for each row execute function listing_quality_private.check_insurance();
create constraint trigger coverage_documentation after insert or update or delete on public.listing_documentation deferrable initially deferred for each row execute function listing_quality_private.check_insurance();
create function public.get_listing_equipment(target_listing_id uuid) returns text[] language sql stable security invoker set search_path='' as $$
 select coalesce(array_agg(name order by sort_order,id),'{}') from public.listing_equipment where listing_id=target_listing_id
$$;
revoke all on function public.get_listing_equipment(uuid) from public;
grant execute on function public.get_listing_equipment(uuid) to authenticated;
create function public.set_listing_equipment(target_listing_id uuid,items text[]) returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.listings where id=target_listing_id and owner_id=auth.uid() and status in ('draft','changes_requested') and deletion_started_at is null for update;
 if not found then raise exception 'Listing not editable'; end if;
 if items is null or cardinality(items)>40 or exists(select 1 from unnest(items) x where x is null or char_length(trim(x)) not between 1 and 60) then raise exception 'Invalid equipment'; end if;
 delete from public.listing_equipment where listing_id=target_listing_id;
 insert into public.listing_equipment(listing_id,name,sort_order) select target_listing_id,trim(x),ord-1 from unnest(items) with ordinality t(x,ord);
end $$;
revoke all on function public.set_listing_equipment(uuid,text[]) from public;
grant execute on function public.set_listing_equipment(uuid,text[]) to authenticated;
-- Reallocate two gallery points to extra views, preserving the 100-point scale.
update listing_quality_private.settings set weights=jsonb_set(weights,'{photos}',to_jsonb(greatest((weights->>'photos')::int-2,0)))||jsonb_build_object('extraShots',least((weights->>'photos')::int,2)),revision=revision+1;
create or replace function listing_quality_private.completeness(target uuid) returns jsonb language sql stable security definer set search_path='' as $$
 with facts as (
 select l.*,listing_quality_private.taxonomy_readiness(l) taxonomy,
  (select count(*) from public.listing_flaws f where f.listing_id=l.id) flaw_count,
  (select count(*) from public.listing_modifications m where m.listing_id=l.id) mod_count,
  d.document_type,d.legal_origin,d.registration_region,d.taxes_current,d.emissions_status,d.registration_card,d.insurance_current,
  (select count(distinct (s.service_date,lower(trim(s.description)))) from public.listing_service_records s where s.listing_id=l.id and s.service_date<=current_date) services,
  exists(select 1 from public.listing_service_records s where s.listing_id=l.id and s.document_available and s.service_date<=current_date) receipts,
  (select count(distinct storage_path) from public.listing_media m where m.listing_id=l.id and m.deletion_started_at is null and exists(select 1 from storage.objects o where o.bucket_id='listing-media' and o.name=m.storage_path)) photos,
  exists(select 1 from public.listing_videos v where v.listing_id=l.id and v.status='ready' and v.external_url ~* '^https://(www\.)?(youtube\.com|youtu\.be|vimeo\.com)/') video,
  ((l.has_known_issues=false and not exists(select 1 from public.listing_flaws f where f.listing_id=l.id)) or
   (l.has_known_issues=true and exists(select 1 from public.listing_flaws f where f.listing_id=l.id) and not exists(select 1 from public.listing_flaws f where f.listing_id=l.id and nullif(trim(f.description),'') is null))) defects,
  ((l.has_modifications=false and not exists(select 1 from public.listing_modifications m where m.listing_id=l.id)) or
   (l.has_modifications=true and exists(select 1 from public.listing_modifications m where m.listing_id=l.id) and not exists(select 1 from public.listing_modifications m where m.listing_id=l.id and nullif(trim(m.description),'') is null))) mods
 from public.listings l left join public.listing_documentation d on d.listing_id=l.id where l.id=target
 ), criteria as (
 select c.*,(s.weights->>c.key)::integer points from facts f cross join listing_quality_private.settings s cross join lateral (values
 ('datedServices','Servicios con fecha',case when f.services>=2 then 1.0 when f.services=1 then 2.0/3 else 0 end,'Añade servicios distintos con fecha y descripción.'),
 ('serviceReceipts','Comprobantes de servicio',case when f.receipts then 1 else 0 end,'Indica si conservas un comprobante de servicio.'),
 ('legalStatus','Situación legal',((f.document_type is not null)::int+(f.legal_origin is not null)::int+(f.registration_region is not null)::int+coalesce((f.taxes_current<>'unknown')::int,0)+coalesce((f.emissions_status<>'unknown')::int,0))/5.0,'Completa factura, origen, entidad, tenencias y verificación.'),
 ('documents','Documentación declarada',(coalesce((f.registration_card<>'unknown')::int,0)+coalesce((f.insurance_current<>'unknown')::int,0))/2.0,'Declara tarjeta de circulación y seguro; no es una certificación.'),
 ('engine','Motor',case when nullif(trim(f.engine),'') is not null then 1 else 0 end,'Describe el motor sin inferir especificaciones.'),
 ('drivetrain','Tracción',case when f.drivetrain in ('Delantera','Trasera','Integral','4x4','Otra') then 1 else 0 end,'Indica la tracción.'),
 ('colors','Colores',(case when nullif(trim(f.exterior_color),'') is not null then 0.6 else 0 end)+(case when nullif(trim(f.interior_color),'') is not null then 0.4 else 0 end),'Indica colores exterior e interior.'),
 ('photos','Tomas clave',case when (select count(distinct m.shot) from public.listing_media m where m.listing_id=f.id and m.shot in ('frente','perfil','trasera','interior','tablero','motor') and m.deletion_started_at is null and exists(select 1 from storage.objects o where o.bucket_id='listing-media' and o.name=m.storage_path))=6 then 1 else 0 end,'Etiqueta las seis tomas clave.'),
 ('extraShots','Trasera ¾ y cajuela',case when (select count(distinct m.shot) from public.listing_media m where m.listing_id=f.id and m.shot in ('trasera34','cajuela') and m.deletion_started_at is null and exists(select 1 from storage.objects o where o.bucket_id='listing-media' and o.name=m.storage_path))=2 then 1 else 0 end,'Añade trasera ¾ y cajuela.'),
 ('video','Video',case when f.video then 1 else 0 end,'Añade un enlace válido de YouTube o Vimeo.'),
 ('defects','Detalle de problemas',case when f.defects and f.has_known_issues and (f.flaw_count>=2 or exists(select 1 from public.listing_flaws where listing_id=f.id and photo_id is not null)) then 1 else 0 end,'Responde no o describe cada problema conocido.'),
 ('modifications','Detalle de modificaciones',case when f.mods and f.has_modifications then 1 else 0 end,'Responde no o describe cada modificación.')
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
 select jsonb_build_object('score',coalesce(sum(earned),0),'breakdown',coalesce(jsonb_agg(jsonb_build_object('key',key,'label',label,'points',points,'earned',earned,'hint',case when earned<points then hint end) order by key),'[]'::jsonb)) from earned
$$;

create or replace function public.update_listing_quality_settings(target_weights jsonb,target_min_score integer,target_reason text,expected_revision bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare previous listing_quality_private.settings; k text; total integer:=0;
begin
 if not coalesce(editorial_private.is_operator(),false) then raise exception 'FORBIDDEN'; end if;
 if jsonb_typeof(target_weights) is distinct from 'object' or target_min_score is null or target_min_score not between 0 and 100 or length(trim(coalesce(target_reason,''))) not between 1 and 500 then raise exception 'INVALID'; end if;
 perform pg_advisory_xact_lock(hashtextextended('br28-editorial',0));
 select * into previous from listing_quality_private.settings for update;
 if expected_revision is distinct from previous.revision then raise exception 'CONFLICT'; end if;
 if (select count(*) from jsonb_object_keys(target_weights))<>(select count(*) from jsonb_object_keys(previous.weights)) then raise exception 'INVALID'; end if;
 for k in select jsonb_object_keys(previous.weights) loop
  if not target_weights ? k or jsonb_typeof(target_weights->k)<>'number' or target_weights->>k !~ '^[0-9]{1,2}$' then raise exception 'INVALID'; end if;
  total:=total+(target_weights->>k)::integer;
 end loop;
 if total<>60 then raise exception 'INVALID'; end if;
 update listing_quality_private.settings set weights=target_weights,editorial_min_score=target_min_score,revision=revision+1;
 insert into listing_quality_private.settings_audit(actor_id,reason,previous,next) select auth.uid(),trim(target_reason),to_jsonb(previous),to_jsonb(s) from listing_quality_private.settings s;
 return public.get_listing_quality_settings();
end $$;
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
end $$;
commit;
