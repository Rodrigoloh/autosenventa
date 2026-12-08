begin;
update listing_quality_private.settings set editorial_min_score=85,revision=revision+1 where editorial_min_score<>85;
create or replace function public.get_listing_readiness(target_listing_id uuid,target_attestations boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare l public.listings; codes text[]; items jsonb; extra jsonb; steps jsonb; photos integer; story_length integer;
begin
 if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into l from public.listings where id=target_listing_id and (owner_id=auth.uid() or public.is_staff());
 if not found then raise exception 'NOT_FOUND'; end if;
 codes:=public.evaluate_listing_submission_readiness(l.id,target_attestations,target_attestations,target_attestations,target_attestations,'2026-07-20-v1');
 if l.status not in ('draft','changes_requested') then codes:=array_append(codes,'listing_not_draft'); end if;
 if l.owner_id<>auth.uid() then codes:=array_append(codes,'not_owner'); end if;
 if exists(select 1 from seller_access_private.settings where enabled) and not exists(select 1 from seller_access_private.access where user_id=l.owner_id) then codes:=array_append(codes,'seller_access_required'); end if;
 if exists(select 1 from seller_access_private.settings s where s.enabled and s.active_limit<=(select count(*) from public.listings x where x.owner_id=l.owner_id and x.id<>l.id and x.status in ('submitted','in_review','changes_requested','approved','published','paused'))) then codes:=array_append(codes,'seller_active_limit'); end if;
 select count(*) into photos from public.listing_media m where m.listing_id=l.id and m.deletion_started_at is null and exists(select 1 from storage.objects o where o.bucket_id='listing-media' and o.name=m.storage_path);
 story_length:=length(trim(coalesce(l.owner_description,'')));
 if photos<6 and not 'insufficient_photos'=any(codes) then codes:=array_append(codes,'insufficient_photos'); end if;
 if l.has_known_issues then
   if 'missing_known_issues_statement'=any(codes) then codes:=array_append(array_remove(codes,'missing_known_issues_statement'),'required_issues_rows'); end if;
 end if;
 if l.has_modifications then
   if 'missing_modifications_statement'=any(codes) then codes:=array_append(array_remove(codes,'missing_modifications_statement'),'required_mod_rows'); end if;
 end if;
 select jsonb_agg(jsonb_build_object('key',case key when 'missing_public_username' then 'publicUsername' when 'missing_brand' then 'brand' when 'missing_model' then 'model' when 'missing_year' then 'year' when 'missing_mileage' then 'mileage' when 'missing_transmission' then 'transmission' when 'invalid_price' then 'price' when 'missing_location' then 'location' when 'description_too_short' then 'story' when 'missing_known_issues_statement' then 'knownIssuesAnswer' when 'missing_modifications_statement' then 'modificationsAnswer' when 'insufficient_photos' then 'photos' when 'missing_attestations' then 'attestations' when 'required_issues_rows' then 'knownIssuesRows' when 'required_mod_rows' then 'modificationsRows' else key end,'label',label,'step',step,'level',case when key in ('missing_public_username','missing_cover','invalid_photo_order','photo_operation_pending','missing_storage_object','listing_not_draft','deletion_in_progress','not_owner','seller_access_required','seller_active_limit') then 'operational' else 'required' end,'satisfied',not key=any(codes),'hint',case when key=any(codes) then case key when 'description_too_short' then format('Faltan %s caracteres en la historia.',120-story_length) when 'insufficient_photos' then format('Agrega %s foto(s) más. El mínimo es 6.',6-photos) else hint end end) order by ord) into items from (values
 (1,'missing_public_username','Username','perfil','Completa tu username.'),
 (2,'missing_brand','Marca','vehiculo','Selecciona o escribe la marca.'),
 (3,'missing_model','Modelo','vehiculo','Selecciona o escribe el modelo.'),
 (4,'missing_year','Año','vehiculo','Indica el año.'),
 (5,'missing_mileage','Kilometraje','vehiculo','Indica el kilometraje; cero es válido.'),
 (6,'missing_transmission','Transmisión','vehiculo','Indica la transmisión.'),
 (7,'invalid_price','Precio','vehiculo','Ingresa un precio mayor que cero.'),
 (8,'missing_location','Ubicación','vehiculo','Indica ciudad y estado.'),
 (9,'description_too_short','Historia','historia','Escribe al menos 120 caracteres.'),
 (10,'missing_known_issues_statement','Problemas conocidos','estado','Responde sí/no y, si es sí, añade una fila.'),
 (11,'missing_modifications_statement','Modificaciones','estado','Responde sí/no y, si es sí, añade una fila.'),
 (12,'insufficient_photos','Seis fotos','fotos','Finaliza al menos seis fotos.'),
 (13,'missing_cover','Portada','fotos','Selecciona una portada.'),
 (14,'invalid_photo_order','Orden de fotos','fotos','Corrige el orden de las fotos.'),
 (15,'photo_operation_pending','Operaciones de fotos','fotos','Finaliza las operaciones pendientes.'),
 (16,'missing_storage_object','Archivos de fotos','fotos','Recupera los archivos faltantes.'),
 (17,'missing_attestations','Declaraciones','declaraciones','Acepta las cuatro declaraciones.'),
 (18,'listing_not_draft','Estado editable','envio','El anuncio ya no se puede enviar.'),
 (19,'deletion_in_progress','Borrado pendiente','envio','El anuncio está en proceso de borrado.'),
 (20,'not_owner','Titular del anuncio','envio','Solo el propietario puede enviar.'),
 (21,'seller_access_required','Acceso vendedor','envio','Solicita acceso para vender.'),
 (22,'seller_active_limit','Límite de anuncios activos','envio','Alcanzaste el límite de anuncios activos.')
 ,(23,'required_issues_rows','Detalle de problemas','estado','Agrega al menos un problema conocido.'),
 (24,'required_mod_rows','Detalle de modificaciones','estado','Agrega al menos una modificación.')
 ) r(ord,key,label,step,hint) where (key<>'required_issues_rows' or l.has_known_issues is true) and (key<>'required_mod_rows' or l.has_modifications is true);
 select coalesce(jsonb_agg(jsonb_build_object('key','recommended.'||(x->>'key'),'label',x->>'label','step',case when x->>'key' in ('photos','video') then 'fotos' when x->>'key' in ('datedServices','serviceReceipts') then 'servicios' else 'detalle' end,'level','recommended','satisfied',(x->>'earned')::int=(x->>'points')::int,'hint',x->'hint')),'[]') into extra from jsonb_array_elements(listing_quality_private.completeness(l.id)->'breakdown') x where (select weights ? (x->>'key') from listing_quality_private.settings);
 items:=items||extra;
 select jsonb_agg(to_jsonb(r) order by key) into steps from (select x->>'step' key,coalesce(bool_and((x->>'satisfied')::boolean) filter(where x->>'level'='required'),true) as "requiredComplete",coalesce(bool_and((x->>'satisfied')::boolean) filter(where x->>'level'='recommended'),true) as "recommendedComplete" from jsonb_array_elements(items) x group by x->>'step') r;
 return jsonb_build_object('canSubmit',not (codes && array[
   'missing_brand','missing_model','missing_year','missing_mileage','missing_transmission','invalid_price',
   'missing_location','description_too_short','missing_known_issues_statement','missing_modifications_statement',
   'required_issues_rows','required_mod_rows','insufficient_photos','missing_attestations'
 ]::text[]),'operationalCodes',to_jsonb(array(select code from unnest(codes) code where code in (
   'missing_public_username','missing_cover','invalid_photo_order','photo_operation_pending','missing_storage_object',
   'listing_not_draft','deletion_in_progress','not_owner','seller_access_required','seller_active_limit'
 ))),'items',items,'steps',steps);
end $$;
create or replace function public.update_listing_quality_settings(target_weights jsonb,target_min_score integer,target_reason text,expected_revision bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare previous listing_quality_private.settings; k text; total integer:=0;
begin
 if not coalesce(editorial_private.is_operator(),false) then raise exception 'FORBIDDEN'; end if;
 if target_weights->>'photos' is distinct from '8' or target_weights->>'extraShots' is distinct from '2' then raise exception 'INVALID'; end if;
 if jsonb_typeof(target_weights) is distinct from 'object' or target_min_score is distinct from 85 or length(trim(coalesce(target_reason,''))) not between 1 and 500 then raise exception 'INVALID'; end if;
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
commit;
