begin;
create type public.listing_photo_shot as enum ('frente','perfil','trasera','interior','tablero','motor','llantas','detalle','defecto','otra');
alter table public.listing_media add column shot public.listing_photo_shot;
alter table public.listings add column capture_meta jsonb check(capture_meta is null or (
 octet_length(capture_meta::text)<=8192 and jsonb_typeof(capture_meta)='object'
 and capture_meta ?& array['lector_version','campos_detectados','campos_corregidos','tomas_por_camara','tomas_etiquetadas_a_mano']
 and capture_meta-array['lector_version','campos_detectados','campos_corregidos','tomas_por_camara','tomas_etiquetadas_a_mano']='{}'
 and jsonb_typeof(capture_meta->'lector_version')='string' and jsonb_typeof(capture_meta->'campos_detectados')='object'
 and jsonb_typeof(capture_meta->'campos_corregidos')='array' and not jsonb_path_exists(capture_meta,'$.campos_corregidos[*] ? (@.type() != "string")')
 and jsonb_typeof(capture_meta->'tomas_por_camara')='number' and (capture_meta->>'tomas_por_camara') ~ '^[0-9]+$'
 and jsonb_typeof(capture_meta->'tomas_etiquetadas_a_mano')='number' and (capture_meta->>'tomas_etiquetadas_a_mano') ~ '^[0-9]+$'));
revoke select on public.listings from anon,authenticated,public;
do $$ declare cols text; begin
 select string_agg(quote_ident(attname),',') into cols from pg_attribute where attrelid='public.listings'::regclass and attnum>0 and not attisdropped and attname<>'capture_meta';
 execute format('grant select (%s) on public.listings to anon,authenticated',cols);
end $$;
create function public.get_listing_capture_meta(target_listing_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select capture_meta from public.listings where id=target_listing_id and (owner_id=auth.uid() or public.is_staff())
$$;
revoke all on function public.get_listing_capture_meta(uuid) from public;
grant execute on function public.get_listing_capture_meta(uuid) to authenticated;
create function public.set_listing_photo_layout(target_listing_id uuid, photos jsonb, cover_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare ids uuid[];
begin
 if jsonb_typeof(photos) is distinct from 'array' then raise exception 'Invalid photos'; end if;
 select array_agg((x->>'id')::uuid order by ord) into ids from jsonb_array_elements(photos) with ordinality t(x,ord);
 if cover_id is null or not cover_id=any(coalesce(ids,'{}')) then raise exception 'Invalid cover'; end if;
 perform public.reorder_listing_photos(target_listing_id,ids);
 perform public.set_listing_photo_cover(cover_id);
 update public.listing_media m set shot=(x->>'shot')::public.listing_photo_shot from jsonb_array_elements(photos) x where m.listing_id=target_listing_id and m.id=(x->>'id')::uuid and x ? 'shot';
end $$;
revoke all on function public.set_listing_photo_layout(uuid,jsonb,uuid) from public;
grant execute on function public.set_listing_photo_layout(uuid,jsonb,uuid) to authenticated;
create function public.finalize_listing_photo_with_shot(target_reservation_id uuid,target_requester_id uuid,verified_mime_type text,verified_size_bytes bigint,verified_width integer,verified_height integer,manifest jsonb,target_shot public.listing_photo_shot) returns uuid language plpgsql security definer set search_path='' as $$
declare media uuid;
begin
 media:=public.finalize_listing_photo_variants(target_reservation_id,target_requester_id,verified_mime_type,verified_size_bytes,verified_width,verified_height,manifest);
 update public.listing_media set shot=target_shot where id=media;
 return media;
end $$;
revoke all on function public.finalize_listing_photo_with_shot(uuid,uuid,text,bigint,integer,integer,jsonb,public.listing_photo_shot) from public,anon,authenticated;
grant execute on function public.finalize_listing_photo_with_shot(uuid,uuid,text,bigint,integer,integer,jsonb,public.listing_photo_shot) to service_role;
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

commit;
